"use client";

import React from "react";
import { CheckCircle2, Download, FileJson, Loader2, X, AlertCircle } from "lucide-react";
import type { RenderJob } from "@depthforge/shared";

interface RenderQueueModalProps {
  job: RenderJob | null;
  error: string | null;
  onClose: () => void;
}

export const RenderQueueModal: React.FC<RenderQueueModalProps> = ({ job, error, onClose }) => {
  if (!job && !error) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-hairline bg-surface p-5 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              1080×1920 MP4 Export Pipeline
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-muted">
              {job ? `${job.id} · ${job.queueBackend}` : "Export error"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded p-1 text-muted transition hover:bg-elevated hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/20 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <div className="font-medium">Could not reach render API</div>
              <div className="mt-1 text-rose-200/80">{error}</div>
              <div className="mt-2 font-mono text-[10px] text-muted">
                Start the backend with: pnpm dev:api
              </div>
            </div>
          </div>
        ) : job ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 font-medium text-ink">
                  {job.status === "completed" ? (
                    <CheckCircle2 className="h-4 w-4 text-teal-signal" />
                  ) : job.status === "failed" ? (
                    <AlertCircle className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Loader2 className="h-4 w-4 animate-spin text-amber-signal" />
                  )}
                  {job.status.replace("-", " ").toUpperCase()}
                </span>
                <span className="font-mono text-amber-signal">{job.progress}%</span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#22D3EE] transition-all duration-300"
                  style={{ width: `${job.progress}%` }}
                />
              </div>

              <p className="text-xs text-muted">{job.stageMessage}</p>
            </div>

            {job.metrics && (
              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="rounded border border-hairline bg-obsidian p-2.5">
                  <div className="text-[10px] text-muted">FRAMES</div>
                  <div className="mt-0.5 text-ink">
                    {job.metrics.renderedFrames}/{job.metrics.totalFrames}
                  </div>
                </div>
                <div className="rounded border border-hairline bg-obsidian p-2.5">
                  <div className="text-[10px] text-muted">ENGINE</div>
                  <div className="mt-0.5 truncate text-teal-signal">
                    {job.renderEngine ?? "queued"}
                  </div>
                </div>
                <div className="rounded border border-hairline bg-obsidian p-2.5">
                  <div className="text-[10px] text-muted">SFX CUES</div>
                  <div className="mt-0.5 text-ink">{job.sfxEvents?.length ?? 0} cues</div>
                </div>
              </div>
            )}

            {job.fallbackReason && (
              <div className="rounded border border-amber-signal/30 bg-amber-signal/10 px-2.5 py-2 font-mono text-[10px] text-amber-200">
                {job.fallbackReason}
              </div>
            )}

            {job.filterComplex && (
              <div className="rounded-md border border-hairline bg-obsidian p-2.5">
                <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                  FFmpeg Audio Filtergraph (Ducking + SFX)
                </div>
                <code className="block overflow-x-auto whitespace-nowrap font-mono text-[10px] text-amber-signal/90">
                  {job.filterComplex}
                </code>
              </div>
            )}

            {job.ffmpegCommand && (
              <div className="rounded-md border border-hairline bg-obsidian p-2.5">
                <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                  FFmpeg Pipeline Command
                </div>
                <code className="block overflow-x-auto whitespace-nowrap font-mono text-[10px] text-teal-signal/90">
                  {job.ffmpegCommand}
                </code>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              {job.manifestUrl && (
                <a
                  href={job.manifestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="studio-btn-secondary"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  Manifest JSON
                </a>
              )}
              {job.downloadUrl && job.status === "completed" && (
                <a
                  href={job.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="studio-btn-primary"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Export
                </a>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
