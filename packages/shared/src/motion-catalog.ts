import type { TransitionType, VisualStyleId } from "./schemas.js";

/**
 * Curated registry referencing GovinduSasanka/opus-motion-library patterns
 * (615+ motions, 97 transitions, 148 styles engine, deterministic seeded props).
 */
export interface MotionStyleSpec {
  id: VisualStyleId;
  name: string;
  description: string;
  bgBase: string;
  bgSecondary: string;
  accentPrimary: string;
  accentSecondary: string;
  gridOpacity: number;
  contrast: number;
  saturate: number;
  blendHint: string;
}

export const MOTION_STYLES: Record<VisualStyleId, MotionStyleSpec> = {
  "zack-cinematic-3d": {
    id: "zack-cinematic-3d",
    name: "Zack 2.5D Cinema",
    description: "Sculptural studio lighting, deep depth-of-field fog, crisp amber/cyan rim lights.",
    bgBase: "#080A0F",
    bgSecondary: "#151B28",
    accentPrimary: "#F59E0B",
    accentSecondary: "#22D3EE",
    gridOpacity: 0.08,
    contrast: 1.08,
    saturate: 1.12,
    blendHint: "screen",
  },
  "neon-noir": {
    id: "neon-noir",
    name: "Neon Noir",
    description: "High-contrast rain-slicked sodium & teal volumetric shadows.",
    bgBase: "#06090D",
    bgSecondary: "#0D1E2B",
    accentPrimary: "#22D3EE",
    accentSecondary: "#F97316",
    gridOpacity: 0.14,
    contrast: 1.18,
    saturate: 1.24,
    blendHint: "color-dodge",
  },
  "blueprint-cutaway": {
    id: "blueprint-cutaway",
    name: "Technical Cutaway",
    description: "Engineering schematic aesthetic with crisp drafting planes and measurement callouts.",
    bgBase: "#071422",
    bgSecondary: "#0C2A45",
    accentPrimary: "#38BDF8",
    accentSecondary: "#FDE047",
    gridOpacity: 0.22,
    contrast: 1.06,
    saturate: 1.02,
    blendHint: "lighten",
  },
  "clay-documentary": {
    id: "clay-documentary",
    name: "Matte Clay Doc",
    description: "Warm tactile museum diorama look inspired by physical miniature cinematography.",
    bgBase: "#14110E",
    bgSecondary: "#27211B",
    accentPrimary: "#F59E0B",
    accentSecondary: "#E2E8F0",
    gridOpacity: 0.03,
    contrast: 1.02,
    saturate: 0.92,
    blendHint: "soft-light",
  },
  "anime-cel": {
    id: "anime-cel",
    name: "Cel Keyframe",
    description: "Sharp rim highlights, bold graphic ink separation, and speed-line depth cues.",
    bgBase: "#0E1016",
    bgSecondary: "#1E2230",
    accentPrimary: "#FB923C",
    accentSecondary: "#38BDF8",
    gridOpacity: 0.05,
    contrast: 1.16,
    saturate: 1.25,
    blendHint: "normal",
  },
  "risograph-editorial": {
    id: "risograph-editorial",
    name: "Risograph Print",
    description: "Halftone paper texture with dual-ink warm vermilion and steel blue offset.",
    bgBase: "#12110F",
    bgSecondary: "#24201C",
    accentPrimary: "#F97316",
    accentSecondary: "#5EEAD4",
    gridOpacity: 0.06,
    contrast: 1.05,
    saturate: 1.08,
    blendHint: "multiply",
  },
};

export interface TransitionPresetSpec {
  id: TransitionType;
  label: string;
  energy: "low" | "medium" | "high";
  recommendedDurationSec: number;
}

export const TRANSITION_PRESETS: TransitionPresetSpec[] = [
  { id: "whip-pan", label: "Whip Pan", energy: "high", recommendedDurationSec: 0.28 },
  { id: "zoom-punch", label: "Zoom Punch", energy: "high", recommendedDurationSec: 0.32 },
  { id: "iris", label: "Iris Reveal", energy: "medium", recommendedDurationSec: 0.42 },
  { id: "glitch", label: "RGB Glitch", energy: "high", recommendedDurationSec: 0.24 },
  { id: "shutter", label: "Camera Shutter", energy: "high", recommendedDurationSec: 0.22 },
  { id: "light-leak", label: "Light Leak", energy: "medium", recommendedDurationSec: 0.45 },
  { id: "crt-flash", label: "CRT Flash", energy: "high", recommendedDurationSec: 0.25 },
  { id: "ink-wipe", label: "Ink Wipe", energy: "medium", recommendedDurationSec: 0.38 },
  { id: "dissolve", label: "Cross Dissolve", energy: "low", recommendedDurationSec: 0.45 },
  { id: "cut", label: "Hard Cut", energy: "high", recommendedDurationSec: 0.0 },
];

export const OPUS_MOTION_RECIPES = [
  { id: "dolly-depth-reveal", label: "Dolly Depth Reveal", family: "camera-3d" },
  { id: "cutaway-cross-section", label: "Cutaway Cross-Section", family: "explainer" },
  { id: "kinetic-metric-pop", label: "Kinetic Metric Pop", family: "data-viz" },
  { id: "orbital-focus-lock", label: "Orbital Focus Lock", family: "camera-3d" },
  { id: "sonar-ping", label: "Sonar Ping", family: "hud" },
  { id: "parallax-shockwave", label: "Parallax Shockwave", family: "fx" },
] as const;

export const VOICE_PRESETS = [
  { id: "am_michael", label: "Michael (Warm Documentary)", provider: "kokoro" as const, gender: "male" },
  { id: "am_adam", label: "Adam (Punchy Shorts)", provider: "kokoro" as const, gender: "male" },
  { id: "af_heart", label: "Heart (Crisp Explainer)", provider: "kokoro" as const, gender: "female" },
  { id: "en-US-ChristopherNeural", label: "Christopher (Deep Viral)", provider: "edge-tts" as const, gender: "male" },
  { id: "en-US-AriaNeural", label: "Aria (Fast Dynamic)", provider: "edge-tts" as const, gender: "female" },
] as const;

export const CAPTION_PRESETS = {
  "hormozi-amber": {
    preset: "hormozi-amber" as const,
    wordsPerChunk: 3,
    fontSizePx: 66,
    activeColor: "#F59E0B",
    textColor: "#FFFFFF",
    strokeColor: "#07080B",
    uppercase: true,
    popSpring: true,
    yOffsetPct: 68,
  },
  "clean-cinema": {
    preset: "clean-cinema" as const,
    wordsPerChunk: 4,
    fontSizePx: 54,
    activeColor: "#FDE68A",
    textColor: "#F8FAFC",
    strokeColor: "#090A0E",
    uppercase: false,
    popSpring: false,
    yOffsetPct: 71,
  },
  "neon-pulse": {
    preset: "neon-pulse" as const,
    wordsPerChunk: 2,
    fontSizePx: 72,
    activeColor: "#22D3EE",
    textColor: "#FFFFFF",
    strokeColor: "#05070B",
    uppercase: true,
    popSpring: true,
    yOffsetPct: 67,
  },
  "editorial-mono": {
    preset: "editorial-mono" as const,
    wordsPerChunk: 3,
    fontSizePx: 58,
    activeColor: "#FB923C",
    textColor: "#F1F5F9",
    strokeColor: "#0F1117",
    uppercase: true,
    popSpring: true,
    yOffsetPct: 69,
  },
};
