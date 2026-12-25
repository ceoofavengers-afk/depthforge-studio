import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import type { RenderEngine, RenderJob, RenderVideoRequest, SfxMixEvent } from "@depthforge/shared";
import { config } from "../config.js";
import { buildAudioFiltergraph, ensureAudioMixAssets } from "./audio-mixer.js";

const execFileAsync = promisify(execFile);

export type JobUpdateCallback = (patch: Partial<RenderJob>) => void;

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REMOTION_ENTRY = path.resolve(
  THIS_DIR,
  "../../../../packages/remotion-engine/src/entry.ts"
);

let cachedBundleLocation: string | null = null;
let cachedBundlePromise: Promise<string> | null = null;

async function hasCommand(bin: string, flag = "-version"): Promise<boolean> {
  try {
    await execFileAsync(bin, [flag]);
    return true;
  } catch {
    return false;
  }
}

async function resolveBrowserExecutable(): Promise<string | undefined> {
  if (config.remotionChromeExecutable) {
    try {
      await fs.access(config.remotionChromeExecutable);
      return path.resolve(config.remotionChromeExecutable);
    } catch {
      return undefined;
    }
  }
  const absoluteCandidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  for (const binPath of absoluteCandidates) {
    try {
      await fs.access(binPath);
      return binPath;
    } catch {
      // continue checking next path
    }
  }
  for (const name of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      const { stdout } = await execFileAsync("which", [name]);
      const resolved = stdout.trim();
      if (resolved) {
        await fs.access(resolved);
        return resolved;
      }
    } catch {
      // continue checking next name
    }
  }
  return undefined;
}

async function resolveLocalVoiceoverPath(audioUrl?: string): Promise<string | null> {
  if (!audioUrl) return null;
  // Map API-served audio URLs back to local disk for zero-copy FFmpeg muxing
  const match = audioUrl.match(/\/api\/v1\/audio\/([^/?#]+)$/);
  if (match) {
    const local = path.join(config.renderOutputDir, "audio", path.basename(match[1]));
    try {
      await fs.access(local);
      return local;
    } catch {
      return null;
    }
  }
  if (!audioUrl.startsWith("http")) {
    try {
      await fs.access(audioUrl);
      return audioUrl;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Bundles the `@depthforge/remotion-engine` Webpack project once per process
 * using `@remotion/bundler` so subsequent renders skip rebuild overhead.
 */
async function getOrCreateRemotionBundle(onProgress?: (pct: number) => void): Promise<string> {
  if (cachedBundleLocation) {
    try {
      await fs.access(cachedBundleLocation);
      return cachedBundleLocation;
    } catch {
      cachedBundleLocation = null;
    }
  }

  if (cachedBundlePromise) {
    return cachedBundlePromise;
  }

  const entryPoint = process.env.REMOTION_ENTRY_POINT
    ? path.resolve(process.env.REMOTION_ENTRY_POINT)
    : DEFAULT_REMOTION_ENTRY;

  cachedBundlePromise = (async () => {
    const { bundle } = await import("@remotion/bundler");
    const bundled = await bundle({
      entryPoint,
      onProgress: (progress) => {
        const normalized = progress <= 1 ? progress * 100 : progress;
        onProgress?.(Math.max(0, Math.min(100, Math.round(normalized))));
      },
      webpackOverride: (webpackConfig) => ({
        ...webpackConfig,
        resolve: {
          ...webpackConfig.resolve,
          extensionAlias: {
            ...(webpackConfig.resolve?.extensionAlias ?? {}),
            ".js": [".ts", ".tsx", ".js"],
            ".jsx": [".tsx", ".jsx"],
          },
        },
      }),
    });
    cachedBundleLocation = bundled;
    return bundled;
  })();

  try {
    return await cachedBundlePromise;
  } finally {
    cachedBundlePromise = null;
  }
}

export function buildFfmpegCommandPreview(
  req: RenderVideoRequest,
  outputPath: string,
  filterComplex: string,
  inputArgs: string[],
  videoInputLabel = "remotion_frames_silent.mp4"
): string {
  const codecLib = req.codec === "h265" ? "libx265" : "libx264";
  return [
    config.ffmpegBin,
    "-y",
    "-i",
    `"${videoInputLabel}"`,
    ...inputArgs.map((arg) => (arg.includes(" ") ? `"${arg}"` : arg)),
    "-filter_complex",
    `"${filterComplex}"`,
    "-map",
    "0:v:0",
    "-map",
    '"[aout]"',
    "-c:v",
    codecLib,
    "-preset",
    config.videoPreset,
    "-crf",
    String(req.crf),
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    `"${outputPath}"`,
  ].join(" ");
}

/**
 * Executes the full production render pipeline:
 * 1. Prepares SFX cues (`whoosh`, `bass-drop`, `heartbeat`, `tick`, `shutter`, `riser`) & BGM bed.
 * 2. Builds the FFmpeg `-filter_complex` graph with voiceover + sidechain BGM ducking + `adelay` SFX bus.
 * 3. Renders silent 1080x1920 video frames using `@remotion/bundler` + `@remotion/renderer` when Chromium is available.
 * 4. Muxes video + mixed audio into H.264/H.265 MP4 via FFmpeg (falling back cleanly to FFmpeg-only or manifest JSON).
 */
export async function executeRenderPipeline(
  jobId: string,
  req: RenderVideoRequest,
  onUpdate: JobUpdateCallback
): Promise<void> {
  const startedAt = Date.now();
  const jobDir = path.join(config.renderOutputDir, "jobs", jobId);
  await fs.mkdir(jobDir, { recursive: true });

  const totalSec = Math.max(1, req.storyboard.scenes.reduce((s, sc) => s + sc.durationSec, 0));
  const totalFrames = Math.round(totalSec * req.storyboard.fps);
  const silentVideoPath = path.join(jobDir, `${jobId}-video.mp4`);
  const mp4Path = path.join(jobDir, `${jobId}.mp4`);
  const manifestPath = path.join(jobDir, "manifest.json");
  const compositionId = `ShortVideo25D-${req.storyboard.fps}fps`;
  const effectiveAudioUrl = req.audioUrl ?? req.storyboard.audioUrl;
  const effectiveWords = req.words ?? req.storyboard.words;
  const bgmConfig = req.backgroundMusic ?? req.storyboard.backgroundMusic;

  onUpdate({
    status: "preparing",
    progress: 10,
    stageMessage: "Validating 2.5D scene graph, camera keyframes & 9:16 safe zones…",
    metrics: { totalFrames, renderedFrames: 0 },
  });

  // Step 1: Ensure SFX WAV files and BGM bed exist, then build FFmpeg ducking + SFX filtergraph
  onUpdate({
    status: "synthesizing-audio",
    progress: 20,
    stageMessage: "Synthesizing SFX cue assets & building FFmpeg music ducking filtergraph…",
  });

  const { sfxEvents, bgmPath } = await ensureAudioMixAssets(
    req.storyboard,
    totalSec,
    req.enableSfx ?? true,
    req.sfxGainDb ?? -4,
    bgmConfig
  );
  const localVoicePath = await resolveLocalVoiceoverPath(effectiveAudioUrl);
  const audioGraph = buildAudioFiltergraph({
    voiceInputPath: localVoicePath ?? "",
    voiceIsLavfiNull: !localVoicePath,
    totalSec,
    sfxEvents,
    bgmPath,
    backgroundMusic: bgmConfig,
  });

  const ffmpegCmd = buildFfmpegCommandPreview(
    req,
    mp4Path,
    audioGraph.filterComplex,
    audioGraph.inputArgs,
    silentVideoPath
  );

  onUpdate({
    ffmpegCommand: ffmpegCmd,
    filterComplex: audioGraph.filterComplex,
    sfxEvents,
  });

  // Persist reproducible render manifest (including audio filtergraph & SFX events)
  const writeManifest = async (renderEngine: RenderEngine, fallbackReason?: string) => {
    await fs.writeFile(
      manifestPath,
      JSON.stringify(
        {
          jobId,
          createdAt: new Date().toISOString(),
          renderEngine,
          fallbackReason,
          compositionId,
          resolution: "1080x1920",
          fps: req.storyboard.fps,
          codec: req.codec,
          crf: req.crf,
          ffmpegCommand: ffmpegCmd,
          filterComplex: audioGraph.filterComplex,
          sfxEvents,
          backgroundMusic: bgmConfig ?? {
            mood: "cinematic-tension",
            gainDb: -14,
            duckingEnabled: true,
          },
          storyboard: req.storyboard,
          words: effectiveWords,
          audioUrl: effectiveAudioUrl,
        },
        null,
        2
      )
    );
  };

  await writeManifest("manifest-only");

  // Step 2: Check host capabilities for @remotion/renderer (Chromium) and FFmpeg
  const ffmpegReady = await hasCommand(config.ffmpegBin);
  const browserExecutable = await resolveBrowserExecutable();
  const remotionAllowed =
    config.enableRemotionRenderer === "true" ||
    (config.enableRemotionRenderer === "auto" && Boolean(browserExecutable));

  let renderEngine: RenderEngine = "manifest-only";
  let producedFilePath = manifestPath;
  let fallbackReason: string | undefined;
  let remotionRenderedVideoPath: string | null = null;

  // Step 3: Attempt real @remotion/bundler + @remotion/renderer pipeline
  if (remotionAllowed) {
    try {
      onUpdate({
        status: "rendering-frames",
        progress: 30,
        stageMessage: "Bundling @depthforge/remotion-engine with @remotion/bundler…",
      });

      const bundleLocation = await getOrCreateRemotionBundle((bundlePct) => {
        onUpdate({
          status: "rendering-frames",
          progress: 30 + Math.round(bundlePct * 0.14),
          stageMessage: `Bundling Remotion 2.5D composition (${bundlePct}%)…`,
        });
      });

      const { renderMedia, selectComposition } = await import("@remotion/renderer");
      const inputProps = {
        storyboard: req.storyboard,
        words: effectiveWords,
        audioUrl: undefined, // Audio is mixed cleanly via our FFmpeg SFX + ducking filtergraph
        showSafeAreas: req.includeSafeAreaGuides,
        renderMode: browserExecutable ? "auto" : "css-3d",
      };

      const composition = await selectComposition({
        serveUrl: bundleLocation,
        id: compositionId,
        inputProps,
        browserExecutable,
      });

      onUpdate({
        status: "rendering-frames",
        progress: 46,
        stageMessage: `Rendering ${composition.durationInFrames} frames via @remotion/renderer…`,
      });

      await renderMedia({
        composition,
        serveUrl: bundleLocation,
        codec: req.codec === "h265" ? "h265" : "h264",
        crf: req.crf,
        outputLocation: silentVideoPath,
        inputProps,
        browserExecutable,
        concurrency: Math.max(1, config.remotionConcurrency),
        muted: true,
        chromiumOptions: {
          gl: "angle",
        },
        onProgress: ({ progress, renderedFrames }) => {
          onUpdate({
            status: "rendering-frames",
            progress: Math.min(84, 46 + Math.round(progress * 38)),
            stageMessage: `Rendering 2.5D frames via Remotion (${renderedFrames}/${composition.durationInFrames})…`,
            metrics: {
              totalFrames: composition.durationInFrames,
              renderedFrames,
            },
          });
        },
      });

      remotionRenderedVideoPath = silentVideoPath;
    } catch (err) {
      fallbackReason = `Remotion renderer fallback: ${err instanceof Error ? err.message : String(err)}`;
    }
  } else {
    fallbackReason = browserExecutable
      ? "Remotion renderer disabled by ENABLE_REMOTION_RENDERER=false."
      : "Chromium/Chrome executable not detected on host; fell back from @remotion/renderer.";
  }

  // Step 4: FFmpeg final mux (Remotion frames + SFX/BGM ducked audio) or FFmpeg-only fallback
  onUpdate({
    status: "encoding-ffmpeg",
    progress: 88,
    stageMessage: ffmpegReady
      ? `Muxing ${req.codec.toUpperCase()} MP4 with SFX cues & sidechain music ducking…`
      : "FFmpeg not installed on host — exporting complete render manifest & audio mix graph…",
  });

  if (ffmpegReady && remotionRenderedVideoPath) {
    try {
      const args = [
        "-y",
        "-i",
        remotionRenderedVideoPath,
        ...audioGraph.inputArgs,
        "-filter_complex",
        audioGraph.filterComplex,
        "-map",
        "0:v:0",
        "-map",
        audioGraph.audioMapLabel,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        mp4Path,
      ];
      await execFileAsync(config.ffmpegBin, args);
      producedFilePath = mp4Path;
      renderEngine = "remotion-renderer+ffmpeg";
      fallbackReason = undefined;
    } catch (err) {
      fallbackReason = `FFmpeg mux fallback: ${err instanceof Error ? err.message : String(err)}`;
      producedFilePath = remotionRenderedVideoPath;
      renderEngine = "remotion-renderer+ffmpeg";
    }
  } else if (ffmpegReady) {
    try {
      const durationArg = Math.min(totalSec, 15).toFixed(2);
      const args = [
        "-y",
        "-f",
        "lavfi",
        "-i",
        `color=c=0x0b1019:s=1080x1920:r=${req.storyboard.fps}:d=${durationArg}`,
        ...audioGraph.inputArgs,
        "-filter_complex",
        audioGraph.filterComplex,
        "-map",
        "0:v:0",
        "-map",
        audioGraph.audioMapLabel,
        "-c:v",
        req.codec === "h265" ? "libx265" : "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        String(req.crf),
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        mp4Path,
      ];
      await execFileAsync(config.ffmpegBin, args);
      producedFilePath = mp4Path;
      renderEngine = "ffmpeg-compositor";
    } catch (err) {
      fallbackReason = `${fallbackReason ? `${fallbackReason} | ` : ""}FFmpeg encode error: ${
        err instanceof Error ? err.message : String(err)
      }`;
      producedFilePath = manifestPath;
      renderEngine = "manifest-only";
    }
  } else if (remotionRenderedVideoPath) {
    await fs.copyFile(remotionRenderedVideoPath, mp4Path);
    producedFilePath = mp4Path;
    renderEngine = "remotion-renderer+ffmpeg";
    fallbackReason =
      "Rendered real 1080×1920 MP4 via @remotion/renderer (install system FFmpeg to mux SFX & ducked BGM audio tracks).";
  } else {
    fallbackReason = `${fallbackReason ? `${fallbackReason} | ` : ""}FFmpeg binary not installed on host.`;
    renderEngine = "manifest-only";
    producedFilePath = manifestPath;
  }

  await writeManifest(renderEngine, fallbackReason);

  const stat = await fs.stat(producedFilePath);
  const renderTimeMs = Date.now() - startedAt;

  const isMp4 = producedFilePath.endsWith(".mp4");

  onUpdate({
    status: "completed",
    progress: 100,
    renderEngine,
    fallbackReason,
    stageMessage:
      renderEngine === "remotion-renderer+ffmpeg"
        ? fallbackReason
          ? "1080×1920 MP4 rendered via @remotion/renderer (install system FFmpeg to mux SFX & ducked BGM)."
          : "1080×1920 MP4 rendered with @remotion/renderer + FFmpeg SFX & music ducking."
        : renderEngine === "ffmpeg-compositor"
        ? "1080×1920 MP4 rendered via FFmpeg compositor with SFX & music ducking."
        : "Render manifest & FFmpeg audio filtergraph exported (install Chromium + FFmpeg for MP4 encode).",
    completedAt: new Date().toISOString(),
    downloadUrl: isMp4
      ? `${config.publicApiUrl}/api/v1/jobs/${jobId}/download`
      : `${config.publicApiUrl}/api/v1/jobs/${jobId}/manifest`,
    manifestUrl: `${config.publicApiUrl}/api/v1/jobs/${jobId}/manifest`,
    metrics: {
      totalFrames,
      renderedFrames: totalFrames,
      fileSizeBytes: stat.size,
      renderTimeMs,
    },
  });
}

export function createRenderJobId(): string {
  return `job-${randomUUID().slice(0, 8)}`;
}
