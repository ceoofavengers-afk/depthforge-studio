import fs from "node:fs/promises";
import path from "node:path";
import type { BackgroundMusicConfig, SfxMixEvent, Storyboard } from "@depthforge/shared";
import { config } from "../config.js";

export type ActiveSfxCue = SfxMixEvent["cue"];

function dbToLinear(db: number): number {
  return Number(Math.pow(10, db / 20).toFixed(4));
}

function encodeMonoWav(samples: Float32Array, sampleRate = 48000): Buffer {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

/**
 * Deterministic procedural WAV generator for scene SFX cues (`whoosh`, `bass-drop`,
 * `heartbeat`, `tick`, `shutter`, `riser`) so FFmpeg always has crisp local audio assets.
 */
function synthesizeSfxSamples(cue: ActiveSfxCue, sampleRate = 48000): Float32Array {
  let seed = cue.split("").reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17);
  const nextNoise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  switch (cue) {
    case "bass-drop": {
      const len = Math.round(sampleRate * 0.9);
      const out = new Float32Array(len);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        const freq = 140 * Math.exp(-t * 2.8) + 34;
        phase += (2 * Math.PI * freq) / sampleRate;
        const env = Math.min(1, i / (sampleRate * 0.01)) * Math.exp(-t * 3.1);
        out[i] = Math.sin(phase) * env * 0.82;
      }
      return out;
    }
    case "whoosh": {
      const len = Math.round(sampleRate * 0.55);
      const out = new Float32Array(len);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const u = i / len;
        const env = Math.sin(Math.PI * u) ** 1.7;
        const alpha = 0.02 + u * 0.25;
        lp += alpha * (nextNoise() - lp);
        out[i] = lp * env * 0.95;
      }
      return out;
    }
    case "heartbeat": {
      const len = Math.round(sampleRate * 0.8);
      const out = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        const b1 = Math.exp(-Math.pow((t - 0.12) / 0.045, 2));
        const b2 = Math.exp(-Math.pow((t - 0.34) / 0.055, 2)) * 0.72;
        out[i] = Math.sin(2 * Math.PI * 56 * t) * (b1 + b2) * 0.85;
      }
      return out;
    }
    case "tick": {
      const len = Math.round(sampleRate * 0.14);
      const out = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        out[i] = (Math.sin(2 * Math.PI * 1850 * t) * 0.65 + nextNoise() * 0.35) * Math.exp(-t * 48);
      }
      return out;
    }
    case "shutter": {
      const len = Math.round(sampleRate * 0.24);
      const out = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        const t = i / sampleRate;
        const snap1 = Math.exp(-Math.pow((t - 0.025) / 0.01, 2));
        const snap2 = Math.exp(-Math.pow((t - 0.11) / 0.012, 2)) * 0.7;
        out[i] = nextNoise() * (snap1 + snap2) * 0.8;
      }
      return out;
    }
    case "riser":
    default: {
      const len = Math.round(sampleRate * 1.15);
      const out = new Float32Array(len);
      let phase = 0;
      for (let i = 0; i < len; i++) {
        const u = i / len;
        const freq = 180 + Math.pow(u, 2.1) * 920;
        phase += (2 * Math.PI * freq) / sampleRate;
        const env = Math.pow(u, 1.8) * (u > 0.94 ? (1 - u) / 0.06 : 1);
        out[i] = (Math.sin(phase) * 0.55 + nextNoise() * 0.2) * env;
      }
      return out;
    }
  }
}

/**
 * Generates a subtle ambient tension loop WAV for background music ducking when no custom BGM URL is supplied.
 */
function synthesizeBackgroundMusicWav(
  mood: BackgroundMusicConfig["mood"],
  durationSec: number,
  sampleRate = 48000
): Buffer {
  const safeDur = Math.max(2, Math.min(durationSec, 90));
  const len = Math.round(safeDur * sampleRate);
  const out = new Float32Array(len);
  const rootFreq = mood === "editorial-minimal" ? 110 : mood === "ambient-pulse" ? 98 : 82.41;

  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * (mood === "ambient-pulse" ? 1.5 : 0.75) * t);
    const pad =
      Math.sin(2 * Math.PI * rootFreq * t) * 0.45 +
      Math.sin(2 * Math.PI * rootFreq * 1.498 * t) * 0.28 +
      Math.sin(2 * Math.PI * rootFreq * 2 * t) * 0.14;
    out[i] = pad * pulse * 0.28;
  }
  return encodeMonoWav(out, sampleRate);
}

/**
 * Ensures procedural SFX WAV files and optional background music bed exist on disk.
 */
export async function ensureAudioMixAssets(
  storyboard: Storyboard,
  totalSec: number,
  enableSfx: boolean,
  sfxGainDb: number,
  backgroundMusic?: BackgroundMusicConfig
): Promise<{ sfxEvents: SfxMixEvent[]; bgmPath?: string }> {
  const sfxDir = path.join(config.renderOutputDir, "sfx");
  await fs.mkdir(sfxDir, { recursive: true });

  const sfxEvents: SfxMixEvent[] = [];

  if (enableSfx) {
    for (const scene of storyboard.scenes) {
      if (scene.sfxCue === "none") continue;
      const cue = scene.sfxCue;
      const filePath = path.join(sfxDir, `${cue}.wav`);
      try {
        await fs.access(filePath);
      } catch {
        const samples = synthesizeSfxSamples(cue, 48000);
        await fs.writeFile(filePath, encodeMonoWav(samples, 48000));
      }

      sfxEvents.push({
        sceneId: scene.id,
        cue,
        startSec: Number(scene.startSec.toFixed(3)),
        delayMs: Math.max(0, Math.round(scene.startSec * 1000)),
        gainDb: sfxGainDb,
        filePath,
      });
    }
  }

  let bgmPath: string | undefined;
  const bgm = backgroundMusic ?? storyboard.backgroundMusic;
  if (bgm && bgm.mood !== "none") {
    if (bgm.url && !bgm.url.startsWith("http")) {
      bgmPath = bgm.url;
    } else if (!bgm.url) {
      const musicDir = path.join(config.renderOutputDir, "music");
      await fs.mkdir(musicDir, { recursive: true });
      const localPath = path.join(musicDir, `bgm-${bgm.mood}.wav`);
      try {
        await fs.access(localPath);
      } catch {
        await fs.writeFile(localPath, synthesizeBackgroundMusicWav(bgm.mood, Math.max(12, totalSec)));
      }
      bgmPath = localPath;
    }
  }

  return { sfxEvents, bgmPath };
}

export interface AudioFiltergraphSpec {
  inputArgs: string[];
  filterComplex: string;
  audioMapLabel: string;
  ffmpegPreviewArgs: string[];
}

/**
 * Constructs a production-grade FFmpeg `-filter_complex` audio graph combining:
 * 1. Narration voiceover normalization (`[vo]`)
 * 2. Background music bed with volume, fade-out, and sidechain compression ducking under speech
 * 3. Per-scene `sfxCue` placement via `adelay=<ms>|<ms>` summed into `[sfx_bus]`
 * 4. Master `amix` + `alimiter` peak protection outputting `[aout]`
 */
export function buildAudioFiltergraph(params: {
  voiceInputPath: string;
  voiceIsLavfiNull: boolean;
  totalSec: number;
  sfxEvents: SfxMixEvent[];
  bgmPath?: string;
  backgroundMusic?: BackgroundMusicConfig;
}): AudioFiltergraphSpec {
  const { voiceInputPath, voiceIsLavfiNull, totalSec, sfxEvents, bgmPath, backgroundMusic } = params;
  const bgmCfg: BackgroundMusicConfig = backgroundMusic ?? {
    mood: "cinematic-tension",
    gainDb: -14,
    duckingEnabled: true,
    duckingThreshold: 0.03,
    duckingRatio: 6,
    duckingAttackMs: 20,
    duckingReleaseMs: 320,
    fadeOutSec: 1.4,
  };

  // Input index 0 is reserved for video stream in FFmpeg caller
  let nextInputIdx = 1;
  const inputArgs: string[] = [];
  const chains: string[] = [];
  const mixInputs: string[] = [];

  // Voiceover input
  const voIdx = nextInputIdx++;
  if (voiceIsLavfiNull) {
    inputArgs.push("-f", "lavfi", "-i", `anullsrc=r=48000:cl=stereo:d=${totalSec.toFixed(2)}`);
  } else {
    inputArgs.push("-i", voiceInputPath);
  }

  const useDucking = Boolean(bgmPath && bgmCfg.mood !== "none" && bgmCfg.duckingEnabled);
  if (useDucking) {
    chains.push(`[${voIdx}:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[vo_main][vo_sc]`);
  } else {
    chains.push(`[${voIdx}:a]aresample=48000,aformat=channel_layouts=stereo[vo_main]`);
  }
  mixInputs.push("[vo_main]");

  // Background music + sidechain ducking
  if (bgmPath && bgmCfg.mood !== "none") {
    const bgmIdx = nextInputIdx++;
    inputArgs.push("-stream_loop", "-1", "-i", bgmPath);
    const fadeStart = Math.max(0, totalSec - bgmCfg.fadeOutSec).toFixed(2);
    const bgmGain = dbToLinear(bgmCfg.gainDb);

    chains.push(
      `[${bgmIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${bgmGain},atrim=0:${totalSec.toFixed(
        2
      )},afade=t=out:st=${fadeStart}:d=${bgmCfg.fadeOutSec.toFixed(2)}[bgm_bed]`
    );

    if (useDucking) {
      chains.push(
        `[bgm_bed][vo_sc]sidechaincompress=threshold=${bgmCfg.duckingThreshold}:ratio=${bgmCfg.duckingRatio}:attack=${bgmCfg.duckingAttackMs}:release=${bgmCfg.duckingReleaseMs}[bgm_ducked]`
      );
      mixInputs.push("[bgm_ducked]");
    } else {
      mixInputs.push("[bgm_bed]");
    }
  }

  // Scene SFX cue bus
  const sfxLabels: string[] = [];
  for (let i = 0; i < sfxEvents.length; i++) {
    const ev = sfxEvents[i];
    if (!ev.filePath) continue;
    const sfxIdx = nextInputIdx++;
    inputArgs.push("-i", ev.filePath);
    const label = `[sfx_${i}]`;
    const gain = dbToLinear(ev.gainDb);
    chains.push(
      `[${sfxIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${gain},adelay=${ev.delayMs}|${ev.delayMs}${label}`
    );
    sfxLabels.push(label);
  }

  if (sfxLabels.length === 1) {
    mixInputs.push(sfxLabels[0]);
  } else if (sfxLabels.length > 1) {
    chains.push(`${sfxLabels.join("")}amix=inputs=${sfxLabels.length}:duration=longest:normalize=0[sfx_bus]`);
    mixInputs.push("[sfx_bus]");
  }

  if (mixInputs.length === 1) {
    chains.push(`${mixInputs[0]}alimiter=limit=0.95[aout]`);
  } else {
    chains.push(
      `${mixInputs.join("")}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[aout]`
    );
  }

  const filterComplex = chains.join(";");
  return {
    inputArgs,
    filterComplex,
    audioMapLabel: "[aout]",
    ffmpegPreviewArgs: [...inputArgs, "-filter_complex", `"${filterComplex}"`],
  };
}
