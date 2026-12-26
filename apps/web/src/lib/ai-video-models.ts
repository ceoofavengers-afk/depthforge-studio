export type AiVideoProvider = "fal" | "replicate";
export type VideoAspectRatio = "9:16" | "16:9" | "1:1";

export interface AiVideoModel {
  id: string;
  label: string;
  provider: AiVideoProvider;
  endpoint: string; // fal endpoint path or replicate model slug
  supportsT2V: boolean;
  supportsI2V: boolean;
  i2vEndpoint?: string;
  durations: number[];
  defaultDuration: number;
  aspectRatios: VideoAspectRatio[];
  badge: string;
  description: string;
}

export const AI_VIDEO_MODELS: AiVideoModel[] = [
  {
    id: "kling-2.5-turbo-pro",
    label: "Kling 2.5 Turbo Pro",
    provider: "fal",
    endpoint: "fal-ai/kling-video/v2.5-turbo/pro/text-to-video",
    i2vEndpoint: "fal-ai/kling-video/v2.5-turbo/pro/image-to-video",
    supportsT2V: true,
    supportsI2V: true,
    durations: [5, 10],
    defaultDuration: 5,
    aspectRatios: ["9:16", "16:9", "1:1"],
    badge: "BEST MOTION",
    description: "Fast cinematic motion & crisp prompt precision (text or image to video).",
  },
  {
    id: "kling-v3",
    label: "Kling 3.0",
    provider: "fal",
    endpoint: "fal-ai/kling-video/v3/standard/text-to-video",
    i2vEndpoint: "fal-ai/kling-video/v3/pro/image-to-video",
    supportsT2V: true,
    supportsI2V: true,
    durations: [5, 10],
    defaultDuration: 5,
    aspectRatios: ["9:16", "16:9", "1:1"],
    badge: "NATIVE AUDIO",
    description: "Cinema-grade visuals, fluid multi-shot motion, and native sound.",
  },
  {
    id: "hailuo-02",
    label: "MiniMax Hailuo 02",
    provider: "fal",
    endpoint: "fal-ai/minimax/hailuo-02/standard/text-to-video",
    i2vEndpoint: "fal-ai/minimax/hailuo-02/standard/image-to-video",
    supportsT2V: true,
    supportsI2V: true,
    durations: [6, 10],
    defaultDuration: 6,
    aspectRatios: ["9:16", "16:9", "1:1"],
    badge: "PHYSICS PRO",
    description: "Ultra-fluid physics and dynamic human/subject motion.",
  },
  {
    id: "hailuo-02-fast",
    label: "Hailuo 02 Fast (I2V)",
    provider: "fal",
    endpoint: "fal-ai/minimax/hailuo-02-fast/image-to-video",
    i2vEndpoint: "fal-ai/minimax/hailuo-02-fast/image-to-video",
    supportsT2V: false,
    supportsI2V: true,
    durations: [6],
    defaultDuration: 6,
    aspectRatios: ["9:16", "16:9", "1:1"],
    badge: "FASTEST",
    description: "Low-cost rapid image animation for quick camera experiments.",
  },
  {
    id: "wan-2.5-t2v",
    label: "Wan 2.5",
    provider: "replicate",
    endpoint: "wan-video/wan-2.5-t2v",
    supportsT2V: true,
    supportsI2V: false,
    durations: [5, 10],
    defaultDuration: 5,
    aspectRatios: ["9:16", "16:9", "1:1"],
    badge: "REPLICATE",
    description: "Open-weights quality video generation via Replicate.",
  },
  {
    id: "wan-2.1-fast",
    label: "Wan 2.1 Fast",
    provider: "replicate",
    endpoint: "wavespeedai/wan-2.1-t2v-480p",
    supportsT2V: true,
    supportsI2V: false,
    durations: [5],
    defaultDuration: 5,
    aspectRatios: ["9:16", "16:9"],
    badge: "LOW COST",
    description: "Fast 480p draft video generation via Replicate.",
  },
];

export interface CameraPreset {
  id: string;
  label: string;
  short: string;
  promptSuffix: string;
  arrow: string;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "crash-zoom-in",
    label: "Crash Zoom In",
    short: "Zoom In",
    promptSuffix: "dramatic fast crash zoom in toward the subject's eyes, intense momentum, subtle motion blur",
    arrow: "⊕",
  },
  {
    id: "fpv-drone",
    label: "FPV Drone Dive",
    short: "FPV Dive",
    promptSuffix: "high-speed FPV cinema drone diving swooping tightly around the subject, dynamic banking horizon",
    arrow: "↘",
  },
  {
    id: "bullet-time",
    label: "Bullet Time",
    short: "Bullet Time",
    promptSuffix: "frozen bullet-time slow motion moment while the camera orbits smoothly 180 degrees around the subject",
    arrow: "⟳",
  },
  {
    id: "orbit-360",
    label: "Orbit Left",
    short: "Orbit",
    promptSuffix: "smooth stabilized gimbal camera orbiting steadily left around the subject with parallax background depth",
    arrow: "↺",
  },
  {
    id: "handheld-follow",
    label: "Handheld Follow",
    short: "Handheld",
    promptSuffix: "cinematic handheld tracking camera following closely behind the subject with natural organic sway",
    arrow: "⇝",
  },
  {
    id: "slow-dolly",
    label: "Slow Push Dolly",
    short: "Dolly In",
    promptSuffix: "ultra-smooth cinema dolly push-in toward the focal subject with shallow depth of field",
    arrow: "↑",
  },
  {
    id: "whip-pan",
    label: "Whip Pan Reveal",
    short: "Whip Pan",
    promptSuffix: "fast horizontal whip pan with directional motion blur snapping cleanly onto the subject reveal",
    arrow: "⇒",
  },
  {
    id: "crane-up",
    label: "Crane Up",
    short: "Crane Up",
    promptSuffix: "sweeping cinema crane rising upward from low foreground to reveal the grand surrounding environment",
    arrow: "⤴",
  },
  {
    id: "low-angle-hero",
    label: "Low Angle Hero",
    short: "Hero Low",
    promptSuffix: "dramatic low-angle hero tracking shot looking upward at the subject, towering cinematic scale",
    arrow: "△",
  },
  {
    id: "dutch-tilt",
    label: "Dutch Tilt Track",
    short: "Dutch Tilt",
    promptSuffix: "subtle canted Dutch angle tracking laterally with high tension cinema framing",
    arrow: "⤢",
  },
  {
    id: "rack-focus",
    label: "Rack Focus",
    short: "Rack Focus",
    promptSuffix: "shallow-depth-of-field rack focus pulling sharply from misty foreground silhouette to crisp hero subject",
    arrow: "◎",
  },
  {
    id: "static-locked",
    label: "Locked Tripod",
    short: "Locked",
    promptSuffix: "locked-off tripod cinema shot, completely steady frame while natural motion unfolds inside",
    arrow: "□",
  },
];

export interface LookPreset {
  id: string;
  label: string;
  promptSuffix: string;
}

export const LOOK_PRESETS: LookPreset[] = [
  {
    id: "cinema-raw",
    label: "Cinema 35mm",
    promptSuffix: "shot on 35mm anamorphic cinema lens, natural film grain, rich dynamic range, dramatic lighting",
  },
  {
    id: "neon-noir",
    label: "Neon Night",
    promptSuffix: "moody night rain reflections, cyan and amber rim lighting, high-contrast cyberpunk noir cinematography",
  },
  {
    id: "golden-hour",
    label: "Golden Hour",
    promptSuffix: "warm low golden hour volumetric sunlight, lens flare, atmospheric haze, crisp photorealism",
  },
  {
    id: "dark-thriller",
    label: "Dark Thriller",
    promptSuffix: "high-tension thriller cinematography, chiaroscuro shadows, volumetric fog, cold steel highlights",
  },
  {
    id: "documentary",
    label: "Raw Doc",
    promptSuffix: "authentic raw documentary realism, natural available light, lifelike textures, crisp focus",
  },
];

export const STARTER_PROMPTS = [
  "A lone astronaut stepping out of an airlock above glowing storm clouds on Jupiter, volumetric lightning illuminating the visor",
  "Close-up of a futuristic supercar drifting through rain-slicked neon Tokyo streets at midnight, spray erupting off the tires",
  "A medieval knight standing calmly on a misty cliff as a massive shadow crosses the clouds above",
  "Macro shot of glowing molten amber liquid pouring over carved obsidian stone inside a dark forge",
];

export interface GeneratedVideoClip {
  id: string;
  provider: AiVideoProvider;
  modelId: string;
  modelLabel: string;
  prompt: string;
  cameraLabel: string;
  lookLabel: string;
  aspectRatio: VideoAspectRatio;
  durationSec: number;
  status: "queued" | "generating" | "completed" | "failed";
  progress: number;
  statusMessage: string;
  videoUrl?: string;
  statusUrl?: string;
  responseUrl?: string;
  replicatePredictionId?: string;
  error?: string;
  createdAt: string;
}
