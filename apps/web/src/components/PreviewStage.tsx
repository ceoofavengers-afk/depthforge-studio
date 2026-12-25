"use client";

import React, { useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { Box, MonitorSmartphone, Pause, Play, RotateCcw } from "lucide-react";
import { ShortVideo25D } from "@depthforge/remotion-engine";
import type { Storyboard, WordTimestamp } from "@depthforge/shared";

interface PreviewStageProps {
  storyboard: Storyboard;
  words: WordTimestamp[];
  audioUrl?: string;
  showSafeAreas: boolean;
  selectedSceneId: string;
  onSelectScene: (id: string) => void;
}

export const PreviewStage: React.FC<PreviewStageProps> = ({
  storyboard,
  words,
  audioUrl,
  showSafeAreas,
  selectedSceneId,
  onSelectScene,
}) => {
  const playerRef = useRef<PlayerRef>(null);
  const [renderMode, setRenderMode] = useState<"auto" | "webgl" | "css-3d">("css-3d");
  const [isPlaying, setIsPlaying] = useState(false);

  const totalDurationSec = useMemo(
    () => Math.max(1, storyboard.scenes.reduce((s, sc) => s + sc.durationSec, 0)),
    [storyboard.scenes]
  );
  const durationInFrames = Math.max(storyboard.fps, Math.round(totalDurationSec * storyboard.fps));

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    playerRef.current?.seekTo(0);
    playerRef.current?.play();
    setIsPlaying(true);
  };

  const handleJumpToScene = (sceneId: string, startSec: number) => {
    onSelectScene(sceneId);
    const frame = Math.round(startSec * storyboard.fps);
    playerRef.current?.seekTo(frame);
  };

  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-obsidian">
      {/* Live 9:16 Viewport */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3 py-3 sm:p-4 lg:p-6">
        <div className="flex max-h-full w-full flex-col items-center gap-2.5 sm:gap-3">
          <div className="relative aspect-[9/16] h-[min(54dvh,500px)] max-w-[92vw] overflow-hidden rounded-[20px] border border-hairline bg-[#06070a] shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:h-[min(60dvh,560px)] sm:rounded-[22px] lg:h-[min(64vh,640px)]">
            <Player
              ref={playerRef}
              component={ShortVideo25D as unknown as React.FC<Record<string, unknown>>}
              inputProps={{
                storyboard,
                words,
                audioUrl,
                showSafeAreas,
                renderMode,
              }}
              durationInFrames={durationInFrames}
              compositionWidth={1080}
              compositionHeight={1920}
              fps={storyboard.fps}
              style={{ width: "100%", height: "100%" }}
              controls
              loop
              clickToPlay
              acknowledgeRemotionLicense
            />
          </div>

          {/* Transport + Renderer Mode bar */}
          <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface px-2 py-1.5 sm:gap-2 sm:px-2.5">
            <button
              id="preview-play-btn"
              type="button"
              onClick={handleTogglePlay}
              className="studio-btn-secondary min-h-[34px] px-2.5 py-1"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? "Pause" : "Play"}</span>
            </button>
            <button
              id="preview-restart-btn"
              type="button"
              onClick={handleRestart}
              className="studio-btn-secondary min-h-[34px] px-2 py-1"
              title="Restart from frame 0"
              aria-label="Restart from frame 0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <div className="mx-0.5 hidden h-4 w-px bg-hairline sm:block" />
            <div className="flex items-center gap-1 font-mono text-[11px] text-muted">
              <MonitorSmartphone className="h-3.5 w-3.5" />
              <span>{totalDurationSec.toFixed(1)}s</span>
              <span className="text-hairline">·</span>
              <span>{durationInFrames}f</span>
            </div>
            <div className="mx-0.5 hidden h-4 w-px bg-hairline sm:block" />
            <button
              id="toggle-webgl-mode-btn"
              type="button"
              onClick={() => setRenderMode((m) => (m === "webgl" ? "css-3d" : "webgl"))}
              className={`studio-btn-secondary min-h-[34px] px-2.5 py-1 font-mono text-[11px] ${
                renderMode === "webgl" ? "border-teal-signal/60 text-teal-signal" : ""
              }`}
              title="Switch between React Three Fiber WebGL and CSS 3D safe preview"
            >
              <Box className="h-3.5 w-3.5" />
              <span>{renderMode === "webgl" ? "R3F WebGL" : "2.5D Safe"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact Multi-Track Scene Timeline */}
      <div className="shrink-0 border-t border-hairline bg-surface px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 sm:mb-2">
          <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.09em] text-muted sm:gap-3">
            <span className="text-ink">Timeline</span>
            <span>{storyboard.scenes.length} scenes</span>
            <span className="hidden sm:inline">{words.length} timed words</span>
            {audioUrl ? <span className="text-teal-signal">Audio Ready</span> : null}
          </div>
          <span className="hidden font-mono text-[10px] text-muted sm:inline">
            Click a scene clip to seek preview
          </span>
        </div>

        {/* Scene track */}
        <div className="flex gap-1 overflow-x-auto pb-1">
          {storyboard.scenes.map((scene) => {
            const widthPct = Math.max(12, (scene.durationSec / totalDurationSec) * 100);
            const active = scene.id === selectedSceneId;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => handleJumpToScene(scene.id, scene.startSec)}
                style={{ width: `${widthPct}%`, minWidth: 120 }}
                className={`group flex flex-col gap-1 rounded-md border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-amber-signal/80 bg-elevated"
                    : "border-hairline bg-obsidian hover:border-muted/50"
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className={active ? "text-amber-signal" : "text-muted"}>
                    {scene.beat.toUpperCase()}
                  </span>
                  <span className="text-muted">{scene.durationSec.toFixed(1)}s</span>
                </div>
                <div className="truncate text-[11px] font-medium text-ink">{scene.title}</div>
                <div className="flex items-center justify-between font-mono text-[9px] text-muted/90">
                  <span className="text-teal-signal">{scene.transition.type}</span>
                  <span>{scene.layers.length} layers</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
};
