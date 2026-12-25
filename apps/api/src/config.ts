import "dotenv/config";
import path from "node:path";

export const config = {
  port: Number(process.env.API_PORT ?? 4000),
  host: process.env.API_HOST ?? "0.0.0.0",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  publicApiUrl: process.env.PUBLIC_API_URL ?? "http://localhost:4000",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  useRedisQueue: (process.env.USE_REDIS_QUEUE ?? "auto") as "auto" | "true" | "false",
  llmProvider: (process.env.LLM_PROVIDER ?? "deterministic") as
    | "deterministic"
    | "openai"
    | "gemini"
    | "anthropic",
  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
  ttsProvider: (process.env.TTS_PROVIDER ?? "kokoro") as "kokoro" | "edge-tts" | "procedural-wav",
  kokoroVoice: process.env.KOKORO_VOICE ?? "am_michael",
  edgeTtsVoice: process.env.EDGE_TTS_VOICE ?? "en-US-ChristopherNeural",
  edgeTtsBin: process.env.EDGE_TTS_BIN ?? "edge-tts",
  whisperProvider: (process.env.WHISPER_PROVIDER ?? "whisper-cpp") as
    | "whisper-cpp"
    | "openai-whisper"
    | "forced-energy",
  whisperCppBin: process.env.WHISPER_CPP_BIN ?? "whisper-cli",
  whisperModelPath: process.env.WHISPER_MODEL_PATH ?? "./models/ggml-base.en.bin",
  // AI Image & Depth-Map Generation (Flux / SDXL + Depth Anything V2)
  imageProvider: (process.env.IMAGE_PROVIDER ?? "auto") as
    | "auto"
    | "flux"
    | "sdxl"
    | "procedural-svg",
  depthProvider: (process.env.DEPTH_PROVIDER ?? "auto") as
    | "auto"
    | "depth-anything-v2"
    | "procedural-depth",
  falApiKey: process.env.FAL_KEY ?? "",
  replicateApiToken: process.env.REPLICATE_API_TOKEN ?? "",
  huggingFaceToken: process.env.HUGGINGFACE_TOKEN ?? "",
  fluxModel: process.env.FLUX_MODEL ?? "fal-ai/flux/schnell",
  sdxlModel: process.env.SDXL_MODEL ?? "stability-ai/sdxl",
  depthModel: process.env.DEPTH_MODEL ?? "depth-anything/Depth-Anything-V2-Small-hf",

  // Remotion + FFmpeg Render Pipeline
  renderOutputDir: path.resolve(process.env.RENDER_OUTPUT_DIR ?? "./renders"),
  tempWorkDir: path.resolve(process.env.TEMP_WORK_DIR ?? "./tmp"),
  remotionEntryPoint: path.resolve(
    process.env.REMOTION_ENTRY_POINT ?? "../../packages/remotion-engine/src/entry.ts"
  ),
  ffmpegBin: process.env.FFMPEG_BIN ?? "ffmpeg",
  ffprobeBin: process.env.FFPROBE_BIN ?? "ffprobe",
  remotionConcurrency: Number(process.env.REMOTION_CONCURRENCY ?? 2),
  remotionChromeExecutable: process.env.REMOTION_CHROME_EXECUTABLE || undefined,
  enableRemotionRenderer: (process.env.ENABLE_REMOTION_RENDERER ?? "auto") as
    | "auto"
    | "true"
    | "false",
  videoCrf: Number(process.env.VIDEO_CRF ?? 18),
  videoPreset: process.env.VIDEO_PRESET ?? "medium",
};
