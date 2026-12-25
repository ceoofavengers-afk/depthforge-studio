import {
  buildEstimatedWordTimestamps,
  CAPTION_PRESETS,
  MOTION_STYLES,
  type GeneratedScript,
  type GenerateDepthLayersRequest,
  type GenerateDepthLayersResponse,
  type GenerateScriptRequest,
  type GenerateStoryboardRequest,
  type GenerateVoiceoverRequest,
  type RenderJob,
  type RenderVideoRequest,
  type Storyboard,
  type VoiceoverResult,
} from "@depthforge/shared";

const CONFIGURED_API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

function getApiBase(): string | null {
  if (CONFIGURED_API_URL) return CONFIGURED_API_URL;
  if (typeof window === "undefined") return "http://localhost:4000";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return "http://localhost:4000";
  }
  return null;
}

async function safeJsonFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const apiBase = getApiBase();
  if (!apiBase) {
    throw new Error("NO_BACKEND_CONFIGURED");
  }
  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${errText}`);
  }
  return (await res.json()) as T;
}

export async function checkApiHealth(): Promise<{ online: boolean; queueBackend?: string }> {
  const apiBase = getApiBase();
  if (!apiBase) return { online: false };
  try {
    const res = await fetch(`${apiBase}/api/v1/health`, { method: "GET" });
    if (!res.ok) return { online: false };
    const data = (await res.json()) as { queueBackend?: string };
    return { online: true, queueBackend: data.queueBackend };
  } catch {
    return { online: false };
  }
}

export async function apiGenerateScript(payload: GenerateScriptRequest): Promise<GeneratedScript> {
  try {
    return await safeJsonFetch<GeneratedScript>("/api/v1/scripts/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch {
    // Graceful local studio preview fallback if backend isn't running yet
    const topic = payload.topic.trim().replace(/[?.!]+$/, "");
    const beats = [
      {
        id: "beat-1",
        beat: "hook" as const,
        text: `Here is what actually happens inside ${topic} — and why most people miss the split-second trigger.`,
        estimatedSec: 5.5,
      },
      {
        id: "beat-2",
        beat: "setup" as const,
        text: `Zoom straight into the cutaway layer. Two invisible forces lock against each other right beneath the surface.`,
        estimatedSec: 6.5,
      },
      {
        id: "beat-3",
        beat: "twist" as const,
        text: `The instant pressure spikes, a hidden relief mechanism snaps open — flipping the energy in milliseconds.`,
        estimatedSec: 7.0,
      },
      {
        id: "beat-4",
        beat: "cta" as const,
        text: `Follow for more 60-second 2.5D breakdowns of how the world really works.`,
        estimatedSec: 4.5,
      },
    ];
    const fullNarration = beats.map((b) => b.text).join(" ");
    return {
      id: `local-${Date.now().toString(36)}`,
      topic: payload.topic,
      title: topic.slice(0, 52),
      hook: beats[0].text,
      fullNarration,
      cta: beats[3].text,
      estimatedDurationSec: 23.5,
      wordCount: fullNarration.split(/\s+/).length,
      tone: payload.tone,
      beats,
      provider: "browser-local-fallback",
    };
  }
}

export async function apiGenerateStoryboard(payload: GenerateStoryboardRequest): Promise<Storyboard> {
  try {
    return await safeJsonFetch<Storyboard>("/api/v1/storyboard/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch {
    const style = MOTION_STYLES[payload.style];
    const parts = payload.script
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const segments = parts.length ? parts.slice(0, 6) : [payload.script];
    const archetypes = ["organ-pulse", "architectural-slice", "mechanical-gear", "signal-prism", "orbital-sphere"] as const;
    const transitions = ["zoom-punch", "whip-pan", "iris", "shutter", "dissolve"] as const;

    let cursor = 0;
    const scenes = segments.map((narration, i) => {
      const dur = Math.max(3.8, Number((narration.split(/\s+/).length / 2.6).toFixed(1)));
      const arch = archetypes[i % archetypes.length];
      const sc = {
        id: `scene-${i + 1}`,
        order: i,
        beat: (i === 0 ? "hook" : i === segments.length - 1 ? "cta" : "twist") as Storyboard["scenes"][number]["beat"],
        title: narration.split(/\s+/).slice(0, 4).join(" ").replace(/[^a-zA-Z0-9\s]/g, ""),
        narration,
        visualPrompt: `2.5D cutaway in ${style.name} style featuring ${arch}.`,
        motionId: "dolly-depth-reveal",
        startSec: Number(cursor.toFixed(2)),
        durationSec: dur,
        accentBadge: i === 0 ? "HOOK" : i === segments.length - 1 ? "FOLLOW" : `SCENE 0${i + 1}`,
        metricCallout: { value: i === 0 ? "0.02s" : "3.4×", unit: i === 0 ? "TRIGGER" : "PRESSURE" },
        sfxCue: (i === 0 ? "bass-drop" : "whoosh") as Storyboard["scenes"][number]["sfxCue"],
        seed: 100 + i * 57,
        cameraKeyframes: [
          { at: 0, x: i % 2 === 0 ? -0.4 : 0.4, y: 0.15, z: 7.0, tiltX: 3, panY: -8, rollZ: -1, fov: 40, easing: "easeOutBack" as const },
          { at: 1, x: i % 2 === 0 ? 0.3 : -0.3, y: -0.1, z: 4.7, tiltX: -2, panY: 6, rollZ: 1, fov: 35, easing: "easeInOutCubic" as const },
        ],
        lighting: {
          keyColor: "#FFE4B5",
          keyIntensity: 2.2,
          rimColor: style.accentSecondary,
          rimIntensity: 1.6,
          ambientIntensity: 0.44,
          fogColor: style.bgBase,
          fogDensity: 0.055,
          godRays: true,
          godRayAngle: i % 2 === 0 ? -24 : 20,
          godRayOpacity: 0.34,
          vignette: 0.54,
          filmGrain: 0.06,
        },
        layers: [
          {
            id: `s${i + 1}-bg`,
            name: "Depth Dome",
            kind: "backdrop" as const,
            zDepth: -6,
            scale: 2,
            opacity: 1,
            parallaxFactor: 0.25,
            primaryColor: style.bgBase,
            secondaryColor: style.bgSecondary,
            blurPx: 3,
            floatAmplitude: 0.03,
            rotateSpeed: 0.02,
          },
          {
            id: `s${i + 1}-hero`,
            name: `Subject (${arch})`,
            kind: "subject" as const,
            zDepth: 0,
            scale: 1.12,
            opacity: 1,
            parallaxFactor: 1.18,
            primaryColor: style.accentPrimary,
            secondaryColor: style.accentSecondary,
            blurPx: 0,
            archetype: arch,
            label: arch.toUpperCase().replace("-", " "),
            floatAmplitude: 0.14,
            rotateSpeed: 0.25,
          },
        ],
        transition: { type: transitions[i % transitions.length], durationSec: 0.3, direction: "left" as const },
      };
      cursor += dur;
      return sc;
    });

    return {
      id: `sb-local-${Date.now().toString(36)}`,
      title: payload.title ?? "Untitled 2.5D Short",
      width: 1080,
      height: 1920,
      fps: payload.fps,
      style: payload.style,
      platform: payload.platform,
      totalDurationSec: Number(cursor.toFixed(2)),
      scenes,
      captionStyle: CAPTION_PRESETS["hormozi-amber"],
      words: scenes.flatMap((sc) => buildEstimatedWordTimestamps(sc.narration, sc.startSec, sc.durationSec)),
    };
  }
}

export async function apiGenerateVoiceover(payload: GenerateVoiceoverRequest): Promise<VoiceoverResult> {
  try {
    return await safeJsonFetch<VoiceoverResult>("/api/v1/audio/voiceover", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch {
    const estDuration = Math.max(4, Number((payload.script.split(/\s+/).length / (2.65 * payload.speed)).toFixed(2)));
    return {
      audioId: `local-vo-${Date.now().toString(36)}`,
      audioUrl: "",
      mimeType: "audio/wav",
      durationSec: estDuration,
      sampleRate: 24000,
      provider: "procedural-wav",
      voice: payload.voice,
      whisperProvider: "browser-prosody-fallback",
      words: buildEstimatedWordTimestamps(payload.script, 0, estDuration),
    };
  }
}

function buildBrowserDepthSvgPair(payload: GenerateDepthLayersRequest): {
  imageUrl: string;
  depthMapUrl: string;
} {
  const style = MOTION_STYLES[payload.style];
  const w = payload.width;
  const h = payload.height;
  const cx = Math.round(w * 0.5);
  const cy = Math.round(h * 0.43);
  const rgbSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="bg" cx="50%" cy="42%" r="72%"><stop offset="0%" stop-color="${style.bgSecondary}"/><stop offset="70%" stop-color="${style.bgBase}"/><stop offset="100%" stop-color="#050609"/></radialGradient><radialGradient id="orb" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#FFFBEB"/><stop offset="30%" stop-color="${style.accentPrimary}"/><stop offset="100%" stop-color="#080A0F"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#bg)"/><circle cx="${cx}" cy="${cy}" r="360" fill="none" stroke="${style.accentSecondary}" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="18 14"/><circle cx="${cx}" cy="${cy}" r="260" fill="none" stroke="${style.accentPrimary}" stroke-opacity="0.45" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="180" fill="url(#orb)" stroke="${style.accentSecondary}" stroke-opacity="0.7" stroke-width="3"/></svg>`;
  const depthSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="df" cx="50%" cy="43%" r="58%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="30%" stop-color="#CFCFCF"/><stop offset="62%" stop-color="#585858"/><stop offset="100%" stop-color="#050505"/></radialGradient></defs><rect width="${w}" height="${h}" fill="#050505"/><rect width="${w}" height="${h}" fill="url(#df)"/></svg>`;
  return {
    imageUrl: `data:image/svg+xml;utf8,${encodeURIComponent(rgbSvg)}`,
    depthMapUrl: `data:image/svg+xml;utf8,${encodeURIComponent(depthSvg)}`,
  };
}

export async function apiGenerateDepthLayers(
  payload: GenerateDepthLayersRequest
): Promise<GenerateDepthLayersResponse> {
  try {
    return await safeJsonFetch<GenerateDepthLayersResponse>("/api/v1/assets/depth-layers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch {
    const pair = buildBrowserDepthSvgPair(payload);
    return {
      assetId: `local-dl-${Date.now().toString(36)}`,
      sceneId: payload.sceneId,
      prompt: payload.prompt,
      imageUrl: pair.imageUrl,
      depthMapUrl: pair.depthMapUrl,
      imageProviderUsed: "browser-procedural-svg",
      depthProviderUsed: "browser-procedural-depth",
      width: payload.width,
      height: payload.height,
      seed: payload.seed,
      parallaxRecommendations: {
        displacementScale: 0.35,
        midgroundZ: -2.0,
        subjectZ: 0.1,
        foregroundZ: 2.3,
      },
    };
  }
}

export async function apiStartRender(payload: RenderVideoRequest): Promise<RenderJob> {
  try {
    return await safeJsonFetch<RenderJob>("/api/v1/render/video", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "NO_BACKEND_CONFIGURED") {
      throw new Error(
        "Server-side MP4 export requires the Node/FFmpeg render API. Deploy apps/api (Docker/Railway/Render) and set NEXT_PUBLIC_API_URL in Vercel to enable MP4 downloads. All preview, script, storyboard, and depth-layer editing work live right here in your browser."
      );
    }
    throw err;
  }
}

export async function apiGetJob(id: string): Promise<RenderJob> {
  return safeJsonFetch<RenderJob>(`/api/v1/jobs/${id}`, { method: "GET" });
}
