import React from "react";
import type { SceneTransition } from "@depthforge/shared";
import { clamp } from "../math/keyframes.js";

export interface SceneTransitionWrapperProps {
  transition: SceneTransition;
  localTimeSec: number;
  sceneDurationSec: number;
  children: React.ReactNode;
}

/**
 * Opus Motion Library-inspired entry/exit transition layer
 * (whip-pan, zoom-punch, iris, glitch, shutter, light-leak, crt-flash, ink-wipe, dissolve, cut).
 */
export const SceneTransitionWrapper: React.FC<SceneTransitionWrapperProps> = ({
  transition,
  localTimeSec,
  sceneDurationSec,
  children,
}) => {
  const dur = Math.max(0.01, transition.durationSec);
  const enterT = transition.type === "cut" ? 1 : clamp(localTimeSec / dur, 0, 1);
  const exitWindow = Math.min(0.28, sceneDurationSec * 0.14);
  const exitT = clamp((sceneDurationSec - localTimeSec) / Math.max(0.01, exitWindow), 0, 1);

  let transform = "none";
  let opacity = 1;
  let clipPath: string | undefined;
  let filter: string | undefined;
  let flashOverlay: React.ReactNode = null;

  switch (transition.type) {
    case "whip-pan": {
      const sign = transition.direction === "right" ? -1 : 1;
      const slide = (1 - Math.pow(enterT, 0.45)) * 42 * sign;
      transform = `translate3d(${slide}%, 0, 0) scale(${1 + (1 - enterT) * 0.06})`;
      filter = enterT < 0.9 ? `blur(${(1 - enterT) * 14}px)` : undefined;
      break;
    }
    case "zoom-punch": {
      const zoom = 1 + (1 - Math.pow(enterT, 0.42)) * 0.34;
      transform = `scale(${zoom})`;
      opacity = 0.25 + enterT * 0.75;
      break;
    }
    case "iris": {
      const radius = enterT * 125;
      clipPath = `circle(${radius}% at 50% 45%)`;
      break;
    }
    case "glitch": {
      if (enterT < 0.96) {
        const jitter = Math.sin(localTimeSec * 90) * (1 - enterT) * 28;
        transform = `translate3d(${jitter}px, 0, 0) skewX(${(1 - enterT) * 4}deg)`;
        filter = `hue-rotate(${(1 - enterT) * 48}deg) contrast(${1 + (1 - enterT) * 0.35})`;
      }
      break;
    }
    case "shutter": {
      const open = 50 - enterT * 50;
      clipPath = `inset(${open}% 0% ${open}% 0%)`;
      break;
    }
    case "light-leak": {
      opacity = Math.min(1, 0.35 + enterT * 0.65);
      if (enterT < 0.95) {
        flashOverlay = (
          <div
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background: "linear-gradient(125deg, rgba(245,158,11,0.75) 0%, rgba(255,255,255,0.45) 36%, transparent 75%)",
              opacity: (1 - enterT) * 0.85,
              mixBlendMode: "screen",
              zIndex: 60,
            }}
          />
        );
      }
      break;
    }
    case "crt-flash": {
      const scaleY = 0.08 + enterT * 0.92;
      transform = `scaleY(${scaleY})`;
      if (enterT < 0.75) {
        flashOverlay = (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "#FFFFFF",
              opacity: (1 - enterT) * 0.6,
              pointerEvents: "none",
              zIndex: 60,
            }}
          />
        );
      }
      break;
    }
    case "ink-wipe": {
      const pct = (1 - enterT) * 100;
      clipPath = `polygon(${pct}% 0%, 100% 0%, 100% 100%, ${Math.max(0, pct - 18)}% 100%)`;
      break;
    }
    case "dissolve":
      opacity = enterT * Math.min(1, exitT + 0.15);
      break;
    case "cut":
    default:
      break;
  }

  return (
    <div style={{ position: "absolute", inset: 0, transform, opacity, clipPath, filter }}>
      {children}
      {flashOverlay}
    </div>
  );
};
