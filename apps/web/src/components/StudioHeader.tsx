"use client";

import React from "react";
import { Download, ShieldCheck, SlidersHorizontal, Smartphone } from "lucide-react";
import type { PlatformPreset, VideoFps } from "@depthforge/shared";

export type StudioMode = "director" | "ai-video" | "studio-25d";

interface StudioHeaderProps {
  studioMode: StudioMode;
  onStudioModeChange: (mode: StudioMode) => void;
  title: string;
  fps: VideoFps;
  platform: PlatformPreset;
  showSafeAreas: boolean;
  apiOnline: boolean;
  queueBackend?: string;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  onTitleChange: (title: string) => void;
  onFpsChange: (fps: VideoFps) => void;
  onPlatformChange: (platform: PlatformPreset) => void;
  onToggleSafeAreas: () => void;
  onExportMp4: () => void;
  isRendering: boolean;
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  studioMode,
  onStudioModeChange,
  title,
  fps,
  platform,
  showSafeAreas,
  apiOnline,
  queueBackend,
  canInstallPwa = false,
  onInstallPwa,
  onTitleChange,
  onFpsChange,
  onPlatformChange,
  onToggleSafeAreas,
  onExportMp4,
  isRendering,
}) => {
  return (
    <header className="pt-safe shrink-0 border-b border-hairline bg-surface">
      <div className="flex h-14 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
        {/* Brand + 3-Mode Switcher */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <img
            src="/icons/icon-192.png"
            alt="DepthForge"
            className="h-8 w-8 shrink-0 rounded-lg border border-hairline object-cover"
          />
          <div className="flex shrink-0 items-center rounded-md border border-hairline bg-obsidian p-0.5 text-[11px] font-medium">
            {(
              [
                { id: "director", label: "Director" },
                { id: "ai-video", label: "Single" },
                { id: "studio-25d", label: "2.5D" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                id={`mode-${tab.id}-btn`}
                type="button"
                onClick={() => onStudioModeChange(tab.id)}
                className={`rounded px-2.5 py-1 transition sm:px-3 ${
                  studioMode === tab.id
                    ? tab.id === "director"
                      ? "bg-amber-signal font-semibold text-obsidian"
                      : "bg-elevated font-semibold text-ink"
                    : "text-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {studioMode === "studio-25d" && (
            <div className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
              <span className="text-hairline">/</span>
              <input
                id="project-title-input"
                aria-label="Project title"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                className="w-full min-w-0 max-w-[200px] truncate rounded bg-transparent px-1.5 py-1 text-sm font-medium text-ink outline-none transition hover:bg-elevated focus:bg-obsidian focus:ring-1 focus:ring-amber-signal/60"
              />
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {studioMode === "studio-25d" ? (
            <>
              {/* Spec readout */}
              <div className="hidden items-center gap-1.5 rounded-md border border-hairline bg-obsidian px-2.5 py-1 font-mono text-[11px] text-muted xl:flex">
                <span className="text-ink">1080×1920</span>
                <span className="text-hairline">·</span>
                <span>9:16</span>
                <span className="text-hairline">·</span>
                <span className={apiOnline ? "text-teal-signal" : "text-amber-signal"}>
                  {apiOnline ? `API ${queueBackend === "bullmq-redis" ? "REDIS" : "LOCAL"}` : "PREVIEW MODE"}
                </span>
              </div>

              {/* FPS Toggle */}
              <div className="hidden items-center rounded-md border border-hairline bg-obsidian p-0.5 font-mono text-[11px] sm:flex">
                {([30, 60] as VideoFps[]).map((value) => (
                  <button
                    key={value}
                    id={`fps-toggle-${value}`}
                    type="button"
                    onClick={() => onFpsChange(value)}
                    className={`rounded px-2 py-1 transition ${
                      fps === value
                        ? "bg-elevated font-semibold text-amber-signal"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {value}fps
                  </button>
                ))}
              </div>

              {/* Platform Safe Area selector */}
              <div className="hidden items-center gap-1.5 md:flex">
                <SlidersHorizontal className="h-3.5 w-3.5 text-muted" />
                <select
                  id="platform-preset-select"
                  aria-label="Platform safe area preset"
                  value={platform}
                  onChange={(e) => onPlatformChange(e.target.value as PlatformPreset)}
                  className="rounded-md border border-hairline bg-obsidian px-2 py-1 text-xs text-ink outline-none focus:border-amber-signal/70"
                >
                  <option value="universal">Universal 9:16</option>
                  <option value="reels">IG Reels</option>
                  <option value="shorts">YT Shorts</option>
                  <option value="tiktok">TikTok</option>
                </select>
              </div>
            </>
          ) : (
            <div className="hidden items-center gap-1.5 rounded-md border border-hairline bg-obsidian px-2.5 py-1 font-mono text-[11px] text-muted sm:flex">
              <span className="text-ink">
                {studioMode === "director" ? "Autonomous Multi-Shot" : "Single Shot"}
              </span>
              <span className="text-hairline">·</span>
              <span className="text-teal-signal">Kling · Hailuo · Wan</span>
            </div>
          )}

          {canInstallPwa && onInstallPwa && (
            <button
              id="install-pwa-btn"
              type="button"
              onClick={onInstallPwa}
              className="studio-btn-secondary border-amber-signal/50 px-2 py-1.5 text-amber-signal sm:px-2.5"
              title="Install DepthForge Studio app"
              aria-label="Install app"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Install</span>
            </button>
          )}

          {studioMode === "studio-25d" && (
            <>
              <button
                id="toggle-safe-areas-btn"
                type="button"
                onClick={onToggleSafeAreas}
                aria-label="Toggle 9:16 safe area guides"
                className={`studio-btn-secondary px-2 py-1.5 sm:px-3 ${
                  showSafeAreas ? "border-teal-signal/60 text-teal-signal" : ""
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Safe Zone</span>
              </button>

              <button
                id="export-mp4-btn"
                type="button"
                onClick={onExportMp4}
                disabled={isRendering}
                className="studio-btn-primary px-2.5 py-1.5 sm:px-3.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="sm:hidden">{isRendering ? "…" : "Export"}</span>
                <span className="hidden sm:inline">{isRendering ? "Queuing…" : "Export MP4"}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
