import { randomUUID } from "node:crypto";
import {
  buildEstimatedWordTimestamps,
  CAPTION_PRESETS,
  MOTION_STYLES,
  OPUS_MOTION_RECIPES,
  type FocalArchetype,
  type GenerateStoryboardRequest,
  type Storyboard,
  type StoryboardScene,
  type TransitionType,
} from "@depthforge/shared";

const ARCHETYPE_CYCLE: FocalArchetype[] = [
  "organ-pulse",
  "architectural-slice",
  "micro-molecule",
  "mechanical-gear",
  "signal-prism",
  "impact-wave",
  "data-monolith",
  "orbital-sphere",
];

const TRANSITION_CYCLE: TransitionType[] = [
  "zoom-punch",
  "whip-pan",
  "iris",
  "shutter",
  "light-leak",
  "glitch",
  "dissolve",
];

const METRICS_BY_BEAT = [
  { value: "0.02s", unit: "REACTION TIME" },
  { value: "3.4×", unit: "FORCE DELTA" },
  { value: "98%", unit: "RETENTION HOOK" },
  { value: "12 ms", unit: "TRIGGER SNAP" },
  { value: "1:1", unit: "EQUILIBRIUM" },
];

function splitIntoScenes(script: string, requestedCount?: number): string[] {
  const sentences = script
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);

  if (sentences.length === 0) return [script.trim()];
  const desired = requestedCount
    ? Math.max(3, Math.min(10, requestedCount))
    : Math.max(3, Math.min(7, Math.ceil(sentences.length / 2)));

  if (sentences.length <= desired) return sentences;

  const chunks: string[] = [];
  const perChunk = Math.ceil(sentences.length / desired);
  for (let i = 0; i < sentences.length; i += perChunk) {
    chunks.push(sentences.slice(i, i + perChunk).join(" "));
  }
  return chunks;
}

function inferBeat(index: number, total: number): StoryboardScene["beat"] {
  if (index === 0) return "hook";
  if (index === total - 1) return "cta";
  if (index === 1) return "setup";
  if (index === total - 2) return "payoff";
  if (index === Math.floor(total / 2)) return "twist";
  return "escalation";
}

function deriveHeadline(narration: string, beat: StoryboardScene["beat"]): string {
  const clean = narration.replace(/[^a-zA-Z0-9\s-]/g, "").trim();
  const words = clean.split(/\s+/).slice(0, 4).join(" ");
  if (words.length >= 4) {
    return words.replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return `${beat.toUpperCase()} SEQUENCE`;
}

/**
 * Converts a narration script into a timed 2.5D storyboard featuring:
 * - Multi-plane Z-depth parallax layers
 * - Motion Canvas-inspired camera dolly/pan/tilt keyframes
 * - Volumetric lighting presets matched to Opus style engine
 * - High-retention scene transitions & metric callouts
 */
export function generateStoryboardFromScript(req: GenerateStoryboardRequest): Storyboard {
  const styleSpec = MOTION_STYLES[req.style];
  const segments = splitIntoScenes(req.script, req.sceneCount);
  const totalWords = segments.reduce((sum, seg) => sum + seg.split(/\s+/).filter(Boolean).length, 0);
  const desiredDuration = req.targetDurationSec ?? Math.max(15, Math.round(totalWords / 2.6));

  let cursor = 0;
  const scenes: StoryboardScene[] = segments.map((narration, idx) => {
    const segWords = Math.max(1, narration.split(/\s+/).filter(Boolean).length);
    const durationSec = Number(Math.max(2.8, (segWords / Math.max(1, totalWords)) * desiredDuration).toFixed(2));
    const beat = inferBeat(idx, segments.length);
    const archetype = ARCHETYPE_CYCLE[idx % ARCHETYPE_CYCLE.length];
    const secondaryArchetype = ARCHETYPE_CYCLE[(idx + 3) % ARCHETYPE_CYCLE.length];
    const transitionType = TRANSITION_CYCLE[idx % TRANSITION_CYCLE.length];
    const recipe = OPUS_MOTION_RECIPES[idx % OPUS_MOTION_RECIPES.length];
    const dir = idx % 2 === 0 ? 1 : -1;

    const scene: StoryboardScene = {
      id: `scene-${idx + 1}`,
      order: idx,
      beat,
      title: deriveHeadline(narration, beat),
      narration,
      visualPrompt: `Zack D. Films 2.5D cutaway rendering for "${deriveHeadline(narration, beat)}": ${styleSpec.name} lighting, volumetric shafts, depth-of-field fog, sculptural ${archetype} centerpiece.`,
      motionId: recipe.id,
      startSec: Number(cursor.toFixed(2)),
      durationSec,
      accentBadge: beat === "hook" ? "HOOK" : beat === "twist" ? "PLOT TWIST" : beat === "cta" ? "FOLLOW" : `SCENE 0${idx + 1}`,
      metricCallout: METRICS_BY_BEAT[idx % METRICS_BY_BEAT.length],
      sfxCue: beat === "hook" ? "bass-drop" : beat === "twist" ? "shutter" : beat === "cta" ? "riser" : "whoosh",
      seed: 100 + idx * 73,
      cameraKeyframes: [
        {
          at: 0,
          x: Number((0.42 * dir).toFixed(2)),
          y: Number((0.18 * (idx % 2 === 0 ? 1 : -1)).toFixed(2)),
          z: 7.2,
          tiltX: 4 * dir,
          panY: -10 * dir,
          rollZ: -1.4 * dir,
          fov: 40,
          easing: "easeOutBack",
        },
        {
          at: 0.55,
          x: Number((0.08 * -dir).toFixed(2)),
          y: 0.04,
          z: 5.05,
          tiltX: -1 * dir,
          panY: 3 * dir,
          rollZ: 0.4 * dir,
          fov: 36,
          easing: "easeInOutCubic",
        },
        {
          at: 1,
          x: Number((-0.34 * dir).toFixed(2)),
          y: -0.1,
          z: 4.55,
          tiltX: -2.5 * dir,
          panY: 7 * dir,
          rollZ: 1.2 * dir,
          fov: 34,
          easing: "easeInOutCubic",
        },
      ],
      lighting: {
        keyColor: styleSpec.accentPrimary === "#22D3EE" ? "#E0F2FE" : "#FFE4B5",
        keyIntensity: 2.25,
        rimColor: styleSpec.accentSecondary,
        rimIntensity: 1.65,
        ambientIntensity: 0.42,
        fogColor: styleSpec.bgBase,
        fogDensity: 0.054,
        godRays: true,
        godRayAngle: idx % 2 === 0 ? -24 : 20,
        godRayOpacity: 0.34,
        vignette: 0.55,
        filmGrain: 0.06,
      },
      layers: [
        {
          id: `s${idx + 1}-bg`,
          name: "Depth Atmosphere Dome",
          kind: "backdrop",
          zDepth: -6,
          scale: 2.1,
          opacity: 1,
          parallaxFactor: 0.25,
          primaryColor: styleSpec.bgBase,
          secondaryColor: styleSpec.bgSecondary,
          blurPx: 4,
          floatAmplitude: 0.03,
          rotateSpeed: 0.02,
        },
        {
          id: `s${idx + 1}-mid`,
          name: `Midground ${secondaryArchetype}`,
          kind: "midground",
          zDepth: -2.0,
          scale: 1.28,
          opacity: 0.84,
          parallaxFactor: 0.68,
          primaryColor: styleSpec.accentSecondary,
          secondaryColor: styleSpec.bgSecondary,
          blurPx: 1,
          archetype: secondaryArchetype,
          floatAmplitude: 0.09,
          rotateSpeed: -0.15 * dir,
        },
        {
          id: `s${idx + 1}-hero`,
          name: `Focal Subject (${archetype})`,
          kind: "subject",
          zDepth: 0.1,
          scale: 1.12,
          opacity: 1,
          parallaxFactor: 1.2,
          primaryColor: styleSpec.accentPrimary,
          secondaryColor: styleSpec.accentSecondary,
          blurPx: 0,
          archetype,
          label: deriveHeadline(narration, beat).toUpperCase(),
          floatAmplitude: 0.15,
          rotateSpeed: 0.28 * dir,
        },
        {
          id: `s${idx + 1}-fg`,
          name: "Volumetric Dust Field",
          kind: "foreground",
          zDepth: 2.3,
          scale: 1,
          opacity: 0.72,
          parallaxFactor: 1.85,
          primaryColor: styleSpec.accentPrimary,
          secondaryColor: styleSpec.accentSecondary,
          blurPx: 2,
          floatAmplitude: 0.26,
          rotateSpeed: 0.3,
        },
      ],
      transition: {
        type: transitionType,
        durationSec: transitionType === "cut" ? 0 : 0.3,
        direction: idx % 2 === 0 ? "left" : "in",
      },
    };

    cursor += durationSec;
    return scene;
  });

  const words =
    req.words && req.words.length > 0
      ? req.words
      : scenes.flatMap((scene) =>
          buildEstimatedWordTimestamps(scene.narration, scene.startSec, scene.durationSec)
        );

  return {
    id: `sb-${randomUUID().slice(0, 8)}`,
    title: req.title ?? "Untitled 2.5D Short",
    width: 1080,
    height: 1920,
    fps: req.fps,
    style: req.style,
    platform: req.platform,
    totalDurationSec: Number(cursor.toFixed(2)),
    scenes,
    captionStyle: CAPTION_PRESETS["hormozi-amber"],
    words,
  };
}
