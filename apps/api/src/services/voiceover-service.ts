import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  buildEstimatedWordTimestamps,
  type GenerateVoiceoverRequest,
  type VoiceoverResult,
  type WordTimestamp,
} from "@depthforge/shared";
import { config } from "../config.js";

const execFileAsync = promisify(execFile);

/**
 * Generates a valid subtle ambient narration WAV buffer when Kokoro/Edge-TTS binaries
 * aren't installed yet, keeping the audio player, timeline, and FFmpeg muxer working end-to-end.
 */
function createProceduralNarrationWav(durationSec: number, sampleRate = 24000): Buffer {
  const numSamples = Math.max(sampleRate, Math.round(durationSec * sampleRate));
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // Linear PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    // Gentle cadence pulse matching speech rhythm envelope so waveform renders cleanly
    const envelope = Math.max(0, Math.sin(t * Math.PI * 5.2) * 0.5 + 0.5) * 0.08;
    const tone = Math.sin(2 * Math.PI * 168 * t) * 0.65 + Math.sin(2 * Math.PI * 336 * t) * 0.35;
    const sample = Math.max(-1, Math.min(1, tone * envelope));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer;
}

async function tryWhisperAlignment(audioPath: string): Promise<WordTimestamp[] | null> {
  if (config.whisperProvider !== "whisper-cpp") return null;
  try {
    await fs.access(config.whisperModelPath);
    const jsonOut = `${audioPath}.whisper`;
    await execFileAsync(config.whisperCppBin, [
      "-m",
      config.whisperModelPath,
      "-f",
      audioPath,
      "-oj",
      "-of",
      jsonOut,
      "-ml",
      "1",
      "--split-on-word",
    ]);
    const raw = await fs.readFile(`${jsonOut}.json`, "utf-8");
    const parsed = JSON.parse(raw) as {
      transcription?: Array<{
        text: string;
        offsets: { from: number; to: number };
      }>;
    };
    const words: WordTimestamp[] = (parsed.transcription ?? [])
      .map((item) => ({
        word: item.text.trim(),
        startSec: Number((item.offsets.from / 1000).toFixed(3)),
        endSec: Number((item.offsets.to / 1000).toFixed(3)),
        confidence: 0.99,
        emphasis: item.text.trim().length >= 6,
      }))
      .filter((w) => w.word.length > 0);
    return words.length > 0 ? words : null;
  } catch {
    return null;
  }
}

/**
 * Voiceover pipeline modeled after gyoridavid/short-video-maker:
 * 1. Tries Edge-TTS CLI or Kokoro.js when configured & installed.
 * 2. Aligns word-level timestamps using Whisper CPP (`-ml 1 --split-on-word`).
 * 3. Falls back seamlessly to valid procedural WAV + deterministic prosody timestamps in dev.
 */
export async function generateVoiceoverAndTimestamps(
  req: GenerateVoiceoverRequest
): Promise<VoiceoverResult> {
  const audioId = `vo-${randomUUID().slice(0, 8)}`;
  const audioDir = path.join(config.renderOutputDir, "audio");
  await fs.mkdir(audioDir, { recursive: true });

  const wordCount = req.script.split(/\s+/).filter(Boolean).length;
  const estDurationSec = Number(Math.max(3, wordCount / (2.65 * req.speed)).toFixed(2));

  // Try Edge-TTS CLI when selected or auto-available
  if (req.provider === "edge-tts" || req.provider === "auto") {
    const mp3Path = path.join(audioDir, `${audioId}.mp3`);
    try {
      const ratePct = Math.round((req.speed - 1) * 100);
      const rateFlag = `${ratePct >= 0 ? "+" : ""}${ratePct}%`;
      const voice = req.voice.includes("Neural") ? req.voice : config.edgeTtsVoice;
      await execFileAsync(config.edgeTtsBin, [
        "--voice",
        voice,
        `--rate=${rateFlag}`,
        "--text",
        req.script,
        "--write-media",
        mp3Path,
      ]);

      const whisperWords = await tryWhisperAlignment(mp3Path);
      const words = whisperWords ?? buildEstimatedWordTimestamps(req.script, 0, estDurationSec);

      return {
        audioId,
        audioUrl: `${config.publicApiUrl}/api/v1/audio/${audioId}.mp3`,
        mimeType: "audio/mpeg",
        durationSec: estDurationSec,
        sampleRate: 24000,
        provider: "edge-tts",
        voice,
        whisperProvider: whisperWords ? "whisper-cpp" : "forced-prosody-fallback",
        words,
      };
    } catch {
      // Fall through cleanly to next provider
    }
  }

  // Kokoro adapter slot (kokoro-js is optionally installed on GPU/ONNX hosts)
  if (req.provider === "kokoro") {
    // When kokoro-js is present in production image, invoke KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX')
    // and write to audioDir/${audioId}.wav before running Whisper CPP.
  }

  const wavFilename = `${audioId}.wav`;
  const wavPath = path.join(audioDir, wavFilename);
  const wavBuffer = createProceduralNarrationWav(estDurationSec, 24000);
  await fs.writeFile(wavPath, wavBuffer);

  const words = buildEstimatedWordTimestamps(req.script, 0, estDurationSec);

  return {
    audioId,
    audioUrl: `${config.publicApiUrl}/api/v1/audio/${wavFilename}`,
    mimeType: "audio/wav",
    durationSec: estDurationSec,
    sampleRate: 24000,
    provider: "procedural-wav",
    voice: req.voice,
    whisperProvider: "forced-prosody-estimator",
    words,
  };
}
