"use client";

import React from "react";
import { Clapperboard, Download, ShieldCheck, SlidersHorizontal } from "lucide-react";
import type { PlatformPreset, VideoFps } from "@depthforge/shared";

interface StudioHeaderProps {
  title: string;
  fps: VideoFps;
  platform: PlatformPreset;
  showSafeAreas: boolean;
  apiOnline: boolean;
  queueBackend?: string;
  onTitleChange: (title: string) => void;
  onFpsChange: (fps: VideoFps) => void;
  onPlatformChange: (platform: PlatformPreset) => void;
  onToggleSafeAreas: () => void;
  onExportMp4: () => void;
  isRendering: boolean;
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  title,
  fps,
  platform,
  showSafeAreas,
  apiOnline,
  queueBackend,
  onTitleChange,
  onFpsChange,
  onPlatformChange,
  onToggleSafeAreas,
  onExportMp4,
  isRendering,
}) => {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-hairline bg-surface px-4">
      {/* Brand + Project Title */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-signal/15 text-amber-signal">
          <Clapperboard className="h-4 w-4" />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="font-display font-semibold tracking-tight text-ink">DepthForge</span>
          <span className="text-hairline">/</span>
          <input
            id="project-title-input"
            aria-label="Project title"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="w-44 truncate rounded bg-transparent px-1.5 py-0.5 text-sm font-medium text-ink outline-none transition hover:bg-elevated focus:bg-obsidian focus:ring-1 focus:ring-amber-signal/60 sm:w-64"
          />
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        {/* Spec readout */}
        <div className="hidden items-center gap-1.5 rounded-md border border-hairline bg-obsidian px-2.5 py-1 font-mono text-[11px] text-muted lg:flex">
          <span className="text-ink">1080×1920</span>
          <span className="text-hairline">·</span>
          <span>9:16</span>
          <span className="text-hairline">·</span>
          <span className={apiOnline ? "text-teal-signal" : "text-amber-signal"}>
            {apiOnline ? `API ${queueBackend === "bullmq-redis" ? "REDIS" : "LOCAL"}` : "PREVIEW MODE"}
          </span>
        </div>

        {/* FPS Toggle */}
        <div className="flex items-center rounded-md border border-hairline bg-obsidian p-0.5 font-mono text-[11px]">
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

        <button
          id="toggle-safe-areas-btn"
          type="button"
          onClick={onToggleSafeAreas}
          className={`studio-btn-secondary ${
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
          className="studio-btn-primary"
        >
          <Download className="h-3.5 w-3.5" />
          {isRendering ? "Queuing…" : "Export MP4"}
        </button>
      </div>
    </header>
  );
};
