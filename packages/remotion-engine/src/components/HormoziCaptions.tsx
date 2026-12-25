import React from "react";
import { interpolate, spring } from "remotion";
import { PLATFORM_SAFE_AREAS, type CaptionStyle, type PlatformPreset, type WordTimestamp } from "@depthforge/shared";

export interface HormoziCaptionsProps {
  words: WordTimestamp[];
  currentTimeSec: number;
  fps: number;
  style: CaptionStyle;
  platform: PlatformPreset;
}

/**
 * Word-level animated captions modeled after Alex Hormozi / gyoridavid/short-video-maker
 * locked inside the 9:16 platform safe band from social-media-skills/remotion-shorts-skill.
 */
export const HormoziCaptions: React.FC<HormoziCaptionsProps> = ({
  words,
  currentTimeSec,
  fps,
  style,
  platform,
}) => {
  if (!words.length) return null;

  // Group words into punchy display chunks
  const chunkSize = Math.max(1, style.wordsPerChunk);
  const chunks: WordTimestamp[][] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize));
  }

  const activeChunkIndex = chunks.findIndex((chunk, idx) => {
    const first = chunk[0];
    const last = chunk[chunk.length - 1];
    const nextFirst = chunks[idx + 1]?.[0];
    const chunkEnd = nextFirst ? nextFirst.startSec : last.endSec + 0.35;
    return currentTimeSec >= first.startSec - 0.08 && currentTimeSec < chunkEnd;
  });

  if (activeChunkIndex === -1) return null;
  const activeChunk = chunks[activeChunkIndex];
  const insets = PLATFORM_SAFE_AREAS[platform];

  const chunkStartFrame = Math.floor(activeChunk[0].startSec * fps);
  const localFrame = Math.max(0, Math.floor(currentTimeSec * fps) - chunkStartFrame);
  const chunkPop = style.popSpring
    ? spring({
        frame: localFrame,
        fps,
        config: { damping: 14, stiffness: 220, mass: 0.7 },
      })
    : 1;

  const containerScale = interpolate(chunkPop, [0, 1], [0.88, 1]);

  return (
    <div
      style={{
        position: "absolute",
        left: insets.leftPx,
        right: insets.rightPx,
        top: `${style.yOffsetPct}%`,
        transform: `translateY(-50%) scale(${containerScale})`,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "12px 18px",
        pointerEvents: "none",
        zIndex: 40,
      }}
    >
      {activeChunk.map((item, idx) => {
        const isActive = currentTimeSec >= item.startSec - 0.04 && currentTimeSec <= item.endSec + 0.14;
        const wordAgeFrames = Math.max(0, (currentTimeSec - item.startSec) * fps);
        const wordBounce =
          isActive && style.popSpring
            ? interpolate(wordAgeFrames, [0, 3, 9], [1.0, 1.16, 1.08], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;

        const displayText = style.uppercase ? item.word.toUpperCase() : item.word;
        const color = isActive ? style.activeColor : item.emphasis ? "#FDE68A" : style.textColor;

        return (
          <span
            key={`${activeChunkIndex}-${idx}-${item.word}`}
            style={{
              display: "inline-block",
              fontFamily: "'Montserrat', 'Inter', system-ui, sans-serif",
              fontWeight: 900,
              fontSize: `${style.fontSizePx}px`,
              lineHeight: 1.06,
              letterSpacing: style.uppercase ? "0.02em" : "-0.01em",
              color,
              transform: `scale(${wordBounce}) translateY(${isActive ? -4 : 0}px)`,
              WebkitTextStroke: `${Math.round(style.fontSizePx * 0.12)}px ${style.strokeColor}`,
              paintOrder: "stroke fill",
              textShadow: isActive
                ? `0 10px 28px rgba(0,0,0,0.85), 0 0 22px ${style.activeColor}66`
                : "0 8px 20px rgba(0,0,0,0.82)",
              transition: "color 60ms linear",
            }}
          >
            {displayText}
          </span>
        );
      })}
    </div>
  );
};
