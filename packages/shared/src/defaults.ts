import type { Storyboard, WordTimestamp } from "./schemas.js";
import { CAPTION_PRESETS } from "./motion-catalog.js";

/**
 * Deterministic word timestamp estimator used before Whisper alignment completes
 * or when previewing edits instantaneously inside the Remotion Player.
 */
export function buildEstimatedWordTimestamps(
  narration: string,
  startSec: number,
  durationSec: number
): WordTimestamp[] {
  const rawWords = narration
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  if (rawWords.length === 0) return [];

  const weights = rawWords.map((word) => {
    const cleanLen = word.replace(/[^a-zA-Z0-9]/g, "").length;
    const pauseBonus = /[.!?]$/.test(word) ? 2.4 : /[,;:—-]$/.test(word) ? 1.2 : 0;
    return Math.max(1.5, cleanLen * 0.45 + 1.1 + pauseBonus);
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const effectiveDuration = Math.max(0.5, durationSec * 0.94);
  let cursor = startSec + Math.min(0.12, durationSec * 0.03);

  return rawWords.map((word, idx) => {
    const span = (weights[idx] / totalWeight) * effectiveDuration;
    const isPunchWord =
      word.length >= 6 ||
      /\d/.test(word) ||
      /^(never|stop|secret|brain|explode|seconds|actually|reason|impossible|zero|million|percent|body|heart)/i.test(
        word.replace(/[^a-zA-Z0-9]/g, "")
      );

    const entry: WordTimestamp = {
      word,
      startSec: Number(cursor.toFixed(3)),
      endSec: Number((cursor + span * 0.92).toFixed(3)),
      confidence: 0.96,
      emphasis: isPunchWord,
    };
    cursor += span;
    return entry;
  });
}

export const DEMO_TOPIC = "Why your ears pop on an airplane — and what happens if they didn't";

export const DEMO_STORYBOARD: Storyboard = (() => {
  const scenes: Storyboard["scenes"] = [
    {
      id: "scene-1",
      order: 0,
      beat: "hook",
      title: "The Cabin Pressure Trap",
      narration:
        "The second your plane climbs past 10,000 feet, invisible air pressure begins pushing on your eardrum like a drumhead.",
      visualPrompt:
        "Cross-section 2.5D cutaway of commercial jet cabin altitude drop with glowing cyan pressure waves converging toward a sculptural golden eardrum.",
      motionId: "dolly-depth-reveal",
      startSec: 0,
      durationSec: 6.2,
      accentBadge: "10,000 FT",
      metricCallout: { value: "-26%", unit: "AIR PRESSURE" },
      sfxCue: "bass-drop",
      seed: 101,
      cameraKeyframes: [
        { at: 0, x: -0.35, y: 0.25, z: 7.4, tiltX: 4, panY: -8, rollZ: -2, fov: 40, easing: "easeOutBack" },
        { at: 0.55, x: 0.05, y: 0.05, z: 5.5, tiltX: 1, panY: 2, rollZ: 0.5, fov: 36, easing: "easeInOutCubic" },
        { at: 1, x: 0.28, y: -0.1, z: 4.5, tiltX: -2, panY: 6, rollZ: 1.5, fov: 34, easing: "easeInOutCubic" },
      ],
      lighting: {
        keyColor: "#FFD79A",
        keyIntensity: 2.3,
        rimColor: "#22D3EE",
        rimIntensity: 1.6,
        ambientIntensity: 0.42,
        fogColor: "#080B12",
        fogDensity: 0.055,
        godRays: true,
        godRayAngle: -28,
        godRayOpacity: 0.36,
        vignette: 0.58,
        filmGrain: 0.06,
      },
      layers: [
        {
          id: "s1-bg",
          name: "Stratosphere Gradient Dome",
          kind: "backdrop",
          zDepth: -6,
          scale: 2.1,
          opacity: 1,
          parallaxFactor: 0.25,
          primaryColor: "#0B1628",
          secondaryColor: "#1B314E",
          blurPx: 4,
          floatAmplitude: 0.04,
          rotateSpeed: 0.03,
        },
        {
          id: "s1-mid",
          name: "Pressure Isobar Rings",
          kind: "midground",
          zDepth: -2.2,
          scale: 1.35,
          opacity: 0.85,
          parallaxFactor: 0.65,
          primaryColor: "#22D3EE",
          secondaryColor: "#0EA5E9",
          blurPx: 1,
          archetype: "impact-wave",
          floatAmplitude: 0.08,
          rotateSpeed: -0.12,
        },
        {
          id: "s1-hero",
          name: "Sculptural Eardrum Membrane",
          kind: "subject",
          zDepth: 0,
          scale: 1.12,
          opacity: 1,
          parallaxFactor: 1.15,
          primaryColor: "#F59E0B",
          secondaryColor: "#FDE68A",
          blurPx: 0,
          archetype: "organ-pulse",
          label: "TYMPANIC MEMBRANE",
          floatAmplitude: 0.14,
          rotateSpeed: 0.22,
        },
        {
          id: "s1-fg",
          name: "Atmospheric Dust Particles",
          kind: "foreground",
          zDepth: 2.4,
          scale: 1,
          opacity: 0.72,
          parallaxFactor: 1.8,
          primaryColor: "#FFE4B5",
          secondaryColor: "#22D3EE",
          blurPx: 2,
          floatAmplitude: 0.25,
          rotateSpeed: 0.35,
        },
      ],
      transition: { type: "zoom-punch", durationSec: 0.32, direction: "in" },
    },
    {
      id: "scene-2",
      order: 1,
      beat: "setup",
      title: "Two Sides of the Wall",
      narration:
        "Sea-level air gets trapped right behind it. As the cabin thins out, that hidden pocket expands outward — stretching the membrane tight.",
      visualPrompt:
        "Split cross-section showing trapped amber sea-level molecules pressing against thin translucent barrier while cyan cabin air thins outside.",
      motionId: "cutaway-cross-section",
      startSec: 6.2,
      durationSec: 6.8,
      accentBadge: "PRESSURE DELTA",
      metricCallout: { value: "0.75", unit: "ATM CABIN" },
      sfxCue: "whoosh",
      seed: 204,
      cameraKeyframes: [
        { at: 0, x: 0.55, y: 0.12, z: 6.8, tiltX: 2, panY: 12, rollZ: 1.5, fov: 39, easing: "easeInOutCubic" },
        { at: 0.5, x: 0.0, y: 0.0, z: 5.1, tiltX: -1, panY: 0, rollZ: 0, fov: 36, easing: "easeInOutCubic" },
        { at: 1, x: -0.45, y: -0.18, z: 5.8, tiltX: 3, panY: -10, rollZ: -1, fov: 38, easing: "easeInOutCubic" },
      ],
      lighting: {
        keyColor: "#FDE68A",
        keyIntensity: 2.0,
        rimColor: "#38BDF8",
        rimIntensity: 1.85,
        ambientIntensity: 0.45,
        fogColor: "#080D15",
        fogDensity: 0.05,
        godRays: true,
        godRayAngle: 22,
        godRayOpacity: 0.3,
        vignette: 0.52,
        filmGrain: 0.05,
      },
      layers: [
        {
          id: "s2-bg",
          name: "Depth Grid Chamber",
          kind: "backdrop",
          zDepth: -6,
          scale: 2.0,
          opacity: 1,
          parallaxFactor: 0.3,
          primaryColor: "#09121E",
          secondaryColor: "#14263C",
          blurPx: 3,
          floatAmplitude: 0.03,
          rotateSpeed: 0.02,
        },
        {
          id: "s2-mid",
          name: "Cross-Section Bulkhead",
          kind: "midground",
          zDepth: -1.8,
          scale: 1.25,
          opacity: 0.9,
          parallaxFactor: 0.72,
          primaryColor: "#38BDF8",
          secondaryColor: "#1E293B",
          blurPx: 0,
          archetype: "architectural-slice",
          floatAmplitude: 0.05,
          rotateSpeed: 0.08,
        },
        {
          id: "s2-hero",
          name: "Expanding Gas Molecules",
          kind: "subject",
          zDepth: 0.2,
          scale: 1.08,
          opacity: 1,
          parallaxFactor: 1.2,
          primaryColor: "#FB923C",
          secondaryColor: "#FDE047",
          blurPx: 0,
          archetype: "micro-molecule",
          label: "MIDDLE EAR POCKET",
          floatAmplitude: 0.16,
          rotateSpeed: -0.26,
        },
      ],
      transition: { type: "whip-pan", durationSec: 0.28, direction: "left" },
    },
    {
      id: "scene-3",
      order: 2,
      beat: "twist",
      title: "The Hidden Relief Valve",
      narration:
        "When you yawn or swallow, muscles snap open your Eustachian tube — firing a tiny pressure burst that balances both sides in milliseconds.",
      visualPrompt:
        "Macro mechanical cutaway valve opening cleanly in gold and steel blue with glowing relief airflow stream snapping into equilibrium.",
      motionId: "orbital-focus-lock",
      startSec: 13.0,
      durationSec: 7.0,
      accentBadge: "EUSTACHIAN VALVE",
      metricCallout: { value: "12 ms", unit: "RELEASE POP" },
      sfxCue: "shutter",
      seed: 309,
      cameraKeyframes: [
        { at: 0, x: -0.4, y: -0.35, z: 6.4, tiltX: -6, panY: -12, rollZ: -1.8, fov: 42, easing: "easeOutBack" },
        { at: 0.6, x: 0.1, y: 0.08, z: 4.3, tiltX: 1, panY: 3, rollZ: 0.4, fov: 35, easing: "easeInOutExpo" },
        { at: 1, x: 0.0, y: 0.0, z: 4.8, tiltX: 0, panY: 0, rollZ: 0, fov: 36, easing: "easeInOutCubic" },
      ],
      lighting: {
        keyColor: "#FFE4B5",
        keyIntensity: 2.45,
        rimColor: "#22D3EE",
        rimIntensity: 1.7,
        ambientIntensity: 0.4,
        fogColor: "#07090F",
        fogDensity: 0.048,
        godRays: true,
        godRayAngle: -16,
        godRayOpacity: 0.38,
        vignette: 0.56,
        filmGrain: 0.06,
      },
      layers: [
        {
          id: "s3-bg",
          name: "Aperture Studio Backdrop",
          kind: "backdrop",
          zDepth: -6,
          scale: 2.0,
          opacity: 1,
          parallaxFactor: 0.22,
          primaryColor: "#0A0E16",
          secondaryColor: "#1B2232",
          blurPx: 4,
          floatAmplitude: 0.02,
          rotateSpeed: 0.04,
        },
        {
          id: "s3-mid",
          name: "Acoustic Signal Prism",
          kind: "midground",
          zDepth: -1.5,
          scale: 1.18,
          opacity: 0.88,
          parallaxFactor: 0.78,
          primaryColor: "#22D3EE",
          secondaryColor: "#67E8F9",
          blurPx: 0,
          archetype: "signal-prism",
          floatAmplitude: 0.1,
          rotateSpeed: 0.18,
        },
        {
          id: "s3-hero",
          name: "Biological Valve Mechanism",
          kind: "subject",
          zDepth: 0.15,
          scale: 1.15,
          opacity: 1,
          parallaxFactor: 1.25,
          primaryColor: "#F59E0B",
          secondaryColor: "#CBD5E1",
          blurPx: 0,
          archetype: "mechanical-gear",
          label: "PRESSURE EQUALIZED",
          floatAmplitude: 0.11,
          rotateSpeed: 0.48,
        },
      ],
      transition: { type: "iris", durationSec: 0.38, direction: "in" },
    },
    {
      id: "scene-4",
      order: 3,
      beat: "cta",
      title: "The Pop That Saves Your Hearing",
      narration:
        "Without that pop, cabin pressure could painfully bruise your ear. Follow for more wild 60-second breakdowns of your own body.",
      visualPrompt:
        "Equilibrium orbital sphere radiating balanced amber and cyan rings with clean editorial framing inside the 9:16 Reels safe zone.",
      motionId: "kinetic-metric-pop",
      startSec: 20.0,
      durationSec: 5.5,
      accentBadge: "FOLLOW FOR MORE",
      metricCallout: { value: "1:1", unit: "EQUILIBRIUM" },
      sfxCue: "riser",
      seed: 412,
      cameraKeyframes: [
        { at: 0, x: 0.25, y: 0.18, z: 5.2, tiltX: 3, panY: 5, rollZ: 0.8, fov: 36, easing: "easeInOutCubic" },
        { at: 1, x: 0, y: 0, z: 6.7, tiltX: -1, panY: -2, rollZ: 0, fov: 39, easing: "easeInOutCubic" },
      ],
      lighting: {
        keyColor: "#FDE68A",
        keyIntensity: 2.2,
        rimColor: "#22D3EE",
        rimIntensity: 1.5,
        ambientIntensity: 0.48,
        fogColor: "#080A0F",
        fogDensity: 0.052,
        godRays: true,
        godRayAngle: 14,
        godRayOpacity: 0.28,
        vignette: 0.5,
        filmGrain: 0.05,
      },
      layers: [
        {
          id: "s4-bg",
          name: "Warm Obsidian Void",
          kind: "backdrop",
          zDepth: -6,
          scale: 2.0,
          opacity: 1,
          parallaxFactor: 0.25,
          primaryColor: "#0B0D14",
          secondaryColor: "#1D1B18",
          blurPx: 3,
          floatAmplitude: 0.03,
          rotateSpeed: 0.02,
        },
        {
          id: "s4-hero",
          name: "Balanced Orbital Sphere",
          kind: "subject",
          zDepth: 0,
          scale: 1.12,
          opacity: 1,
          parallaxFactor: 1.1,
          primaryColor: "#F59E0B",
          secondaryColor: "#22D3EE",
          blurPx: 0,
          archetype: "orbital-sphere",
          label: "SAFE AT 35,000 FT",
          floatAmplitude: 0.12,
          rotateSpeed: 0.26,
        },
      ],
      transition: { type: "dissolve", durationSec: 0.4, direction: "out" },
    },
  ];

  const words = scenes.flatMap((scene) =>
    buildEstimatedWordTimestamps(scene.narration, scene.startSec, scene.durationSec)
  );

  return {
    id: "sb-airplane-ears-demo",
    title: "Why Your Ears Pop On Planes",
    width: 1080,
    height: 1920,
    fps: 30,
    style: "zack-cinematic-3d",
    platform: "universal",
    totalDurationSec: scenes.reduce((sum, s) => sum + s.durationSec, 0),
    scenes,
    captionStyle: CAPTION_PRESETS["hormozi-amber"],
    words,
  };
})();
