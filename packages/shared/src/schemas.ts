import { z } from "zod";

/**
 * Core enums matching 9:16 Reels / YouTube Shorts / TikTok vertical production specs.
 */
export const VideoFpsSchema = z.union([z.literal(30), z.literal(60)]);
export type VideoFps = z.infer<typeof VideoFpsSchema>;

export const PlatformPresetSchema = z.enum(["reels", "shorts", "tiktok", "universal"]);
export type PlatformPreset = z.infer<typeof PlatformPresetSchema>;

/**
 * Visual style engine IDs inspired by GovinduSasanka/opus-motion-library.
 */
export const VisualStyleIdSchema = z.enum([
  "zack-cinematic-3d",
  "neon-noir",
  "blueprint-cutaway",
  "clay-documentary",
  "anime-cel",
  "risograph-editorial",
]);
export type VisualStyleId = z.infer<typeof VisualStyleIdSchema>;

/**
 * Transition presets inspired by GovinduSasanka/opus-motion-library (97 transitions catalog subset).
 */
export const TransitionTypeSchema = z.enum([
  "whip-pan",
  "zoom-punch",
  "iris",
  "glitch",
  "shutter",
  "light-leak",
  "crt-flash",
  "ink-wipe",
  "dissolve",
  "cut",
]);
export type TransitionType = z.infer<typeof TransitionTypeSchema>;

/**
 * 2.5D Focal subject archetypes rendered procedurally by React Three Fiber / Three.js
 * when external raster cutouts or AI renders are not supplied.
 */
export const FocalArchetypeSchema = z.enum([
  "organ-pulse",
  "mechanical-gear",
  "orbital-sphere",
  "architectural-slice",
  "micro-molecule",
  "impact-wave",
  "signal-prism",
  "data-monolith",
]);
export type FocalArchetype = z.infer<typeof FocalArchetypeSchema>;

export const EasingTypeSchema = z.enum([
  "linear",
  "easeInOutCubic",
  "easeOutBack",
  "easeInOutExpo",
  "easeOutElastic",
  "spring",
]);
export type EasingType = z.infer<typeof EasingTypeSchema>;

/**
 * Motion Canvas-inspired camera rig keyframe (dolly Z, pan X/Y, tilt/roll, FOV).
 */
export const CameraKeyframeSchema = z.object({
  at: z.number().min(0).max(1), // normalized time within scene [0..1]
  x: z.number().default(0),
  y: z.number().default(0),
  z: z.number().default(6), // dolly distance
  tiltX: z.number().default(0), // pitch in degrees
  panY: z.number().default(0), // yaw in degrees
  rollZ: z.number().default(0), // dutch angle in degrees
  fov: z.number().min(20).max(85).default(38),
  easing: EasingTypeSchema.default("easeInOutCubic"),
});
export type CameraKeyframe = z.infer<typeof CameraKeyframeSchema>;

/**
 * Individual parallax depth layer placed along the Z axis in the 2.5D stage.
 */
export const DepthLayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["backdrop", "midground", "subject", "foreground", "atmosphere", "callout"]),
  zDepth: z.number().min(-10).max(6),
  scale: z.number().min(0.1).max(4).default(1),
  opacity: z.number().min(0).max(1).default(1),
  parallaxFactor: z.number().min(0).max(2.5).default(1),
  primaryColor: z.string().default("#F59E0B"),
  secondaryColor: z.string().default("#22D3EE"),
  blurPx: z.number().min(0).max(24).default(0),
  archetype: FocalArchetypeSchema.optional(),
  label: z.string().optional(),
  imageUrl: z.string().url().optional(),
  depthMapUrl: z.string().url().optional(),
  floatAmplitude: z.number().min(0).max(1).default(0.15),
  rotateSpeed: z.number().min(-2).max(2).default(0.2),
});
export type DepthLayer = z.infer<typeof DepthLayerSchema>;

export const VolumetricLightingSchema = z.object({
  keyColor: z.string().default("#FFE4B5"),
  keyIntensity: z.number().min(0).max(5).default(2.1),
  rimColor: z.string().default("#22D3EE"),
  rimIntensity: z.number().min(0).max(5).default(1.4),
  ambientIntensity: z.number().min(0).max(2).default(0.45),
  fogColor: z.string().default("#090B10"),
  fogDensity: z.number().min(0).max(0.25).default(0.06),
  godRays: z.boolean().default(true),
  godRayAngle: z.number().min(-70).max(70).default(-24),
  godRayOpacity: z.number().min(0).max(1).default(0.32),
  vignette: z.number().min(0).max(1).default(0.52),
  filmGrain: z.number().min(0).max(0.3).default(0.06),
});
export type VolumetricLighting = z.infer<typeof VolumetricLightingSchema>;

export const SceneTransitionSchema = z.object({
  type: TransitionTypeSchema.default("whip-pan"),
  durationSec: z.number().min(0).max(1.2).default(0.35),
  direction: z.enum(["left", "right", "up", "down", "in", "out"]).default("left"),
});
export type SceneTransition = z.infer<typeof SceneTransitionSchema>;

export const StoryboardSceneSchema = z.object({
  id: z.string(),
  order: z.number().int().min(0),
  beat: z.enum(["hook", "setup", "escalation", "twist", "payoff", "cta"]),
  title: z.string(),
  narration: z.string(),
  visualPrompt: z.string(),
  motionId: z.string().default("dolly-depth-reveal"),
  startSec: z.number().min(0),
  durationSec: z.number().min(0.8).max(30),
  accentBadge: z.string().optional(),
  metricCallout: z
    .object({
      value: z.string(),
      unit: z.string(),
    })
    .optional(),
  sfxCue: z.enum(["whoosh", "bass-drop", "heartbeat", "tick", "shutter", "riser", "none"]).default("whoosh"),
  cameraKeyframes: z.array(CameraKeyframeSchema).min(2),
  lighting: VolumetricLightingSchema,
  layers: z.array(DepthLayerSchema).min(1),
  transition: SceneTransitionSchema,
  seed: z.number().int().default(42),
});
export type StoryboardScene = z.infer<typeof StoryboardSceneSchema>;

export const ScriptBeatSchema = z.object({
  id: z.string(),
  beat: z.enum(["hook", "setup", "escalation", "twist", "payoff", "cta"]),
  text: z.string(),
  estimatedSec: z.number().min(1),
  retentionNote: z.string().optional(),
});
export type ScriptBeat = z.infer<typeof ScriptBeatSchema>;

export const GeneratedScriptSchema = z.object({
  id: z.string(),
  topic: z.string(),
  title: z.string(),
  hook: z.string(),
  fullNarration: z.string(),
  cta: z.string(),
  estimatedDurationSec: z.number(),
  wordCount: z.number().int(),
  tone: z.enum(["curiosity-shock", "scientific-explainer", "story-thriller", "fast-mythbust"]),
  beats: z.array(ScriptBeatSchema),
  provider: z.string(),
});
export type GeneratedScript = z.infer<typeof GeneratedScriptSchema>;

/**
 * Word-level caption timestamp schema (Whisper / Kokoro alignment pattern from gyoridavid/short-video-maker).
 */
export const WordTimestampSchema = z.object({
  word: z.string(),
  startSec: z.number().min(0),
  endSec: z.number().min(0),
  confidence: z.number().min(0).max(1).default(0.98),
  emphasis: z.boolean().default(false),
});
export type WordTimestamp = z.infer<typeof WordTimestampSchema>;

export const CaptionStyleSchema = z.object({
  preset: z.enum(["hormozi-amber", "clean-cinema", "neon-pulse", "editorial-mono"]).default("hormozi-amber"),
  wordsPerChunk: z.number().int().min(1).max(6).default(3),
  fontSizePx: z.number().min(36).max(96).default(66),
  activeColor: z.string().default("#F59E0B"),
  textColor: z.string().default("#FFFFFF"),
  strokeColor: z.string().default("#08090C"),
  uppercase: z.boolean().default(true),
  popSpring: z.boolean().default(true),
  yOffsetPct: z.number().min(48).max(80).default(68),
});
export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;

export const VoiceoverResultSchema = z.object({
  audioId: z.string(),
  audioUrl: z.string(),
  mimeType: z.string(),
  durationSec: z.number().positive(),
  sampleRate: z.number().int().default(24000),
  provider: z.enum(["kokoro", "edge-tts", "procedural-wav"]),
  voice: z.string(),
  whisperProvider: z.string(),
  words: z.array(WordTimestampSchema),
});
export type VoiceoverResult = z.infer<typeof VoiceoverResultSchema>;

export const ImageProviderSchema = z.enum(["auto", "flux", "sdxl", "procedural-svg"]);
export type ImageProvider = z.infer<typeof ImageProviderSchema>;

export const DepthMapProviderSchema = z.enum(["auto", "depth-anything-v2", "procedural-depth"]);
export type DepthMapProvider = z.infer<typeof DepthMapProviderSchema>;

export const BackgroundMusicSchema = z.object({
  url: z.string().optional(),
  mood: z.enum(["cinematic-tension", "ambient-pulse", "editorial-minimal", "none"]).default("cinematic-tension"),
  gainDb: z.number().min(-36).max(6).default(-14),
  duckingEnabled: z.boolean().default(true),
  duckingThreshold: z.number().min(0.005).max(0.5).default(0.03),
  duckingRatio: z.number().min(1).max(20).default(6),
  duckingAttackMs: z.number().min(1).max(500).default(20),
  duckingReleaseMs: z.number().min(20).max(2000).default(320),
  fadeOutSec: z.number().min(0).max(5).default(1.4),
});
export type BackgroundMusicConfig = z.infer<typeof BackgroundMusicSchema>;

export const SfxMixEventSchema = z.object({
  sceneId: z.string(),
  cue: z.enum(["whoosh", "bass-drop", "heartbeat", "tick", "shutter", "riser"]),
  startSec: z.number().min(0),
  delayMs: z.number().int().min(0),
  gainDb: z.number().min(-30).max(6),
  filePath: z.string().optional(),
});
export type SfxMixEvent = z.infer<typeof SfxMixEventSchema>;

export const StoryboardSchema = z.object({
  id: z.string(),
  title: z.string(),
  width: z.literal(1080).default(1080),
  height: z.literal(1920).default(1920),
  fps: VideoFpsSchema.default(30),
  style: VisualStyleIdSchema.default("zack-cinematic-3d"),
  platform: PlatformPresetSchema.default("universal"),
  totalDurationSec: z.number().positive(),
  scenes: z.array(StoryboardSceneSchema).min(1),
  captionStyle: CaptionStyleSchema.default({}),
  audioUrl: z.string().optional(),
  backgroundMusic: BackgroundMusicSchema.optional(),
  words: z.array(WordTimestampSchema).default([]),
});
export type Storyboard = z.infer<typeof StoryboardSchema>;

// ─────────────────────────────────────────────────────────────
// REST API Request / Response Contracts (/api/v1/*)
// ─────────────────────────────────────────────────────────────

export const GenerateScriptRequestSchema = z.object({
  topic: z.string().min(4).max(400),
  targetDurationSec: z.number().min(15).max(90).default(60),
  tone: z
    .enum(["curiosity-shock", "scientific-explainer", "story-thriller", "fast-mythbust"])
    .default("curiosity-shock"),
  audience: z.string().max(120).optional(),
  includeCta: z.boolean().default(true),
});
export type GenerateScriptRequest = z.infer<typeof GenerateScriptRequestSchema>;

export const GenerateStoryboardRequestSchema = z.object({
  script: z.string().min(10).max(4000),
  title: z.string().max(160).optional(),
  style: VisualStyleIdSchema.default("zack-cinematic-3d"),
  fps: VideoFpsSchema.default(30),
  platform: PlatformPresetSchema.default("universal"),
  targetDurationSec: z.number().min(10).max(90).optional(),
  sceneCount: z.number().int().min(3).max(12).optional(),
  words: z.array(WordTimestampSchema).optional(),
});
export type GenerateStoryboardRequest = z.infer<typeof GenerateStoryboardRequestSchema>;

export const GenerateVoiceoverRequestSchema = z.object({
  script: z.string().min(5).max(4000),
  voice: z.string().default("am_michael"),
  provider: z.enum(["auto", "kokoro", "edge-tts", "procedural-wav"]).default("auto"),
  speed: z.number().min(0.7).max(1.5).default(1.08),
});
export type GenerateVoiceoverRequest = z.infer<typeof GenerateVoiceoverRequestSchema>;

export const GenerateDepthLayersRequestSchema = z.object({
  prompt: z.string().min(4).max(800),
  style: VisualStyleIdSchema.default("zack-cinematic-3d"),
  imageProvider: ImageProviderSchema.default("auto"),
  depthProvider: DepthMapProviderSchema.default("auto"),
  sceneId: z.string().optional(),
  seed: z.number().int().default(42),
  width: z.number().int().min(512).max(1440).default(1080),
  height: z.number().int().min(512).max(2560).default(1920),
});
export type GenerateDepthLayersRequest = z.infer<typeof GenerateDepthLayersRequestSchema>;

export const GenerateDepthLayersResponseSchema = z.object({
  assetId: z.string(),
  sceneId: z.string().optional(),
  prompt: z.string(),
  imageUrl: z.string(),
  depthMapUrl: z.string(),
  imageProviderUsed: z.string(),
  depthProviderUsed: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  seed: z.number().int(),
  parallaxRecommendations: z.object({
    displacementScale: z.number(),
    midgroundZ: z.number(),
    subjectZ: z.number(),
    foregroundZ: z.number(),
  }),
});
export type GenerateDepthLayersResponse = z.infer<typeof GenerateDepthLayersResponseSchema>;

export const RenderVideoRequestSchema = z.object({
  storyboard: StoryboardSchema,
  audioUrl: z.string().optional(),
  backgroundMusic: BackgroundMusicSchema.optional(),
  enableSfx: z.boolean().default(true),
  sfxGainDb: z.number().min(-24).max(6).default(-4),
  words: z.array(WordTimestampSchema).optional(),
  codec: z.enum(["h264", "h265"]).default("h264"),
  crf: z.number().int().min(12).max(32).default(18),
  includeSafeAreaGuides: z.boolean().default(false),
});
export type RenderVideoRequest = z.infer<typeof RenderVideoRequestSchema>;

export const RenderJobStatusSchema = z.enum([
  "queued",
  "preparing",
  "synthesizing-audio",
  "rendering-frames",
  "encoding-ffmpeg",
  "completed",
  "failed",
]);
export type RenderJobStatus = z.infer<typeof RenderJobStatusSchema>;

export const RenderEngineSchema = z.enum([
  "remotion-renderer+ffmpeg",
  "ffmpeg-compositor",
  "manifest-only",
]);
export type RenderEngine = z.infer<typeof RenderEngineSchema>;

export const RenderJobSchema = z.object({
  id: z.string(),
  status: RenderJobStatusSchema,
  progress: z.number().min(0).max(100),
  stageMessage: z.string(),
  renderEngine: RenderEngineSchema.optional(),
  fps: VideoFpsSchema,
  width: z.number().int().default(1080),
  height: z.number().int().default(1920),
  durationSec: z.number().positive(),
  queueBackend: z.enum(["bullmq-redis", "in-process"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().optional(),
  downloadUrl: z.string().optional(),
  manifestUrl: z.string().optional(),
  ffmpegCommand: z.string().optional(),
  filterComplex: z.string().optional(),
  sfxEvents: z.array(SfxMixEventSchema).optional(),
  fallbackReason: z.string().optional(),
  error: z.string().optional(),
  metrics: z
    .object({
      totalFrames: z.number().int(),
      renderedFrames: z.number().int(),
      fileSizeBytes: z.number().int().optional(),
      renderTimeMs: z.number().int().optional(),
    })
    .optional(),
});
export type RenderJob = z.infer<typeof RenderJobSchema>;
