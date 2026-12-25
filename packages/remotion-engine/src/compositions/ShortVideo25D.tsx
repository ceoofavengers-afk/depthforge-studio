import React from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import {
  PLATFORM_SAFE_AREAS,
  type Storyboard,
  type WordTimestamp,
} from "@depthforge/shared";
import { ParallaxStage25D } from "../components/ParallaxStage25D.js";
import { HormoziCaptions } from "../components/HormoziCaptions.js";
import { SceneTransitionWrapper } from "../components/SceneTransitions.js";
import { SafeAreaOverlay } from "../components/SafeAreaOverlay.js";

export interface ShortVideo25DProps {
  storyboard: Storyboard;
  words?: WordTimestamp[];
  audioUrl?: string;
  showSafeAreas?: boolean;
  renderMode?: "auto" | "webgl" | "css-3d";
}

/**
 * Master 9:16 (1080x1920) vertical composition integrating:
 * - React Three Fiber / Three.js 2.5D parallax depth scenes
 * - Opus Motion Library-inspired transitions
 * - Hormozi-style word-level animated captions
 * - Reels / Shorts / TikTok safe-area layout guides
 */
export const ShortVideo25D: React.FC<ShortVideo25DProps> = ({
  storyboard,
  words,
  audioUrl,
  showSafeAreas = false,
  renderMode = "auto",
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const currentTimeSec = frame / fps;
  const effectiveWords = words?.length ? words : storyboard.words;
  const effectiveAudioUrl = audioUrl ?? storyboard.audioUrl;
  const insets = PLATFORM_SAFE_AREAS[storyboard.platform];

  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: "#06070A", overflow: "hidden" }}>
      {effectiveAudioUrl ? <Audio src={effectiveAudioUrl} /> : null}

      {storyboard.scenes.map((scene) => {
        const fromFrame = Math.max(0, Math.round(scene.startSec * fps));
        const durFrames = Math.max(1, Math.round(scene.durationSec * fps));

        return (
          <Sequence key={scene.id} from={fromFrame} durationInFrames={durFrames} name={scene.title}>
            <SceneViewport
              scene={scene}
              storyboard={storyboard}
              width={width}
              height={height}
              fps={fps}
              insetsTop={insets.topPx}
              insetsLeft={insets.leftPx}
              insetsRight={insets.rightPx}
              renderMode={renderMode}
            />
          </Sequence>
        );
      })}

      {/* Word-level animated captions inside safe area */}
      <HormoziCaptions
        words={effectiveWords}
        currentTimeSec={currentTimeSec}
        fps={fps}
        style={storyboard.captionStyle}
        platform={storyboard.platform}
      />

      {/* Minimal top retention progress rail */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 8,
          background: "rgba(255,255,255,0.12)",
          zIndex: 70,
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progressPct}%`,
            background: "linear-gradient(90deg, #F59E0B, #22D3EE)",
          }}
        />
      </div>

      {showSafeAreas ? <SafeAreaOverlay platform={storyboard.platform} /> : null}
    </AbsoluteFill>
  );
};

const SceneViewport: React.FC<{
  scene: Storyboard["scenes"][number];
  storyboard: Storyboard;
  width: number;
  height: number;
  fps: number;
  insetsTop: number;
  insetsLeft: number;
  insetsRight: number;
  renderMode: "auto" | "webgl" | "css-3d";
}> = ({ scene, storyboard, width, height, fps, insetsTop, insetsLeft, insetsRight, renderMode }) => {
  const localFrame = useCurrentFrame();
  const localTimeSec = localFrame / fps;
  const progress = Math.min(1, Math.max(0, localTimeSec / Math.max(0.01, scene.durationSec)));
  const subjectLayer = scene.layers.find((l) => l.kind === "subject");

  return (
    <SceneTransitionWrapper
      transition={scene.transition}
      localTimeSec={localTimeSec}
      sceneDurationSec={scene.durationSec}
    >
      <ParallaxStage25D
        scene={scene}
        styleId={storyboard.style}
        progress={progress}
        timeSec={localTimeSec}
        width={width}
        height={height}
        renderMode={renderMode}
      />

      {/* Editorial top HUD callout strictly inside safe-area bounds */}
      <div
        style={{
          position: "absolute",
          top: insetsTop + 18,
          left: insetsLeft,
          right: insetsRight,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          zIndex: 35,
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {scene.accentBadge ? (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                alignSelf: "flex-start",
                padding: "8px 18px",
                borderRadius: 6,
                background: "rgba(10, 12, 18, 0.72)",
                border: "1px solid rgba(245, 158, 11, 0.5)",
                color: "#FBBF24",
                fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.1em",
              }}
            >
              {scene.accentBadge}
            </div>
          ) : null}
          <div
            style={{
              fontFamily: "'Space Grotesk', 'Inter', system-ui, sans-serif",
              fontWeight: 800,
              fontSize: 42,
              lineHeight: 1.08,
              color: "#F8FAFC",
              textShadow: "0 6px 24px rgba(0,0,0,0.8)",
              maxWidth: 580,
            }}
          >
            {scene.title}
          </div>
        </div>

        {scene.metricCallout ? (
          <div
            style={{
              padding: "14px 20px",
              borderRadius: 12,
              background: "rgba(10, 12, 18, 0.72)",
              border: "1px solid rgba(34, 211, 238, 0.45)",
              textAlign: "right",
            }}
          >
            <div
              style={{
                fontFamily: "'Space Grotesk', system-ui, sans-serif",
                fontWeight: 800,
                fontSize: 44,
                lineHeight: 1,
                color: "#22D3EE",
              }}
            >
              {scene.metricCallout.value}
            </div>
            <div
              style={{
                marginTop: 6,
                fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                fontSize: 16,
                letterSpacing: "0.12em",
                color: "#CBD5E1",
              }}
            >
              {scene.metricCallout.unit}
            </div>
          </div>
        ) : null}
      </div>

      {/* Subtle anatomical/mechanical subject label */}
      {subjectLayer?.label ? (
        <div
          style={{
            position: "absolute",
            left: insetsLeft,
            top: "56.5%",
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 16px",
            borderRadius: 4,
            background: "rgba(8, 10, 15, 0.78)",
            borderLeft: "4px solid #22D3EE",
            color: "#E2E8F0",
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            fontSize: 20,
            letterSpacing: "0.09em",
            zIndex: 32,
          }}
        >
          {subjectLayer.label}
        </div>
      ) : null}
    </SceneTransitionWrapper>
  );
};
