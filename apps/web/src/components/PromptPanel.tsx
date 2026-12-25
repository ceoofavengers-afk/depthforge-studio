"use client";

import React from "react";
import { AudioLines, Layers, Sparkles, Wand2 } from "lucide-react";
import { MOTION_STYLES, VOICE_PRESETS, type VisualStyleId } from "@depthforge/shared";

export type ScriptTone =
  | "curiosity-shock"
  | "scientific-explainer"
  | "story-thriller"
  | "fast-mythbust";

interface PromptPanelProps {
  topic: string;
  tone: ScriptTone;
  targetDurationSec: number;
  styleId: VisualStyleId;
  voiceId: string;
  busyStep: string | null;
  onTopicChange: (v: string) => void;
  onToneChange: (v: ScriptTone) => void;
  onDurationChange: (v: number) => void;
  onStyleChange: (v: VisualStyleId) => void;
  onVoiceChange: (v: string) => void;
  onRunFullPipeline: () => void;
  onGenerateScript: () => void;
  onGenerateStoryboard: () => void;
  onGenerateVoiceover: () => void;
}

const QUICK_TOPICS = [
  "Why your ears pop on an airplane — and what happens if they didn't",
  "How noise-canceling headphones erase sound using inverted waves",
  "What happens inside a bridge expansion joint during a heatwave",
  "Why skyscrapers bend several feet in high wind without snapping",
];

export const PromptPanel: React.FC<PromptPanelProps> = ({
  topic,
  tone,
  targetDurationSec,
  styleId,
  voiceId,
  busyStep,
  onTopicChange,
  onToneChange,
  onDurationChange,
  onStyleChange,
  onVoiceChange,
  onRunFullPipeline,
  onGenerateScript,
  onGenerateStoryboard,
  onGenerateVoiceover,
}) => {
  const isBusy = busyStep !== null;

  return (
    <aside className="flex h-full w-full flex-col gap-5 overflow-y-auto bg-surface p-4 pb-8 lg:w-[310px] lg:shrink-0 lg:border-r lg:border-hairline lg:pb-4">
      {/* Topic prompt */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label htmlFor="topic-prompt-input" className="studio-label">
            Video Prompt
          </label>
          <span className="font-mono text-[10px] text-muted">{topic.length}/400</span>
        </div>
        <textarea
          id="topic-prompt-input"
          rows={4}
          maxLength={400}
          value={topic}
          onChange={(e) => onTopicChange(e.target.value)}
          placeholder="Describe a curiosity hook, mechanism, or scientific story to animate in 2.5D…"
          className="studio-input resize-none leading-relaxed"
        />

        <div className="space-y-1.5">
          <span className="text-[10px] uppercase tracking-[0.08em] text-muted/80">Starter hooks</span>
          <div className="flex flex-col gap-1">
            {QUICK_TOPICS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onTopicChange(preset)}
                className="rounded border border-hairline/70 bg-obsidian px-2.5 py-1.5 text-left text-[11px] leading-snug text-muted transition hover:border-amber-signal/50 hover:text-ink"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="h-px bg-hairline" />

      {/* Pacing & Tone */}
      <section className="space-y-3">
        <div>
          <label htmlFor="tone-select" className="studio-label mb-1.5">
            Narrative Tone
          </label>
          <select
            id="tone-select"
            value={tone}
            onChange={(e) => onToneChange(e.target.value as ScriptTone)}
            className="studio-input"
          >
            <option value="curiosity-shock">Curiosity Shock (Zack D. style)</option>
            <option value="scientific-explainer">Scientific Cutaway</option>
            <option value="story-thriller">High-Tension Story</option>
            <option value="fast-mythbust">Fast Mythbust</option>
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="duration-slider" className="studio-label">
              Target Duration
            </label>
            <span className="font-mono text-xs text-ink">{targetDurationSec}s</span>
          </div>
          <input
            id="duration-slider"
            type="range"
            min={15}
            max={60}
            step={5}
            value={targetDurationSec}
            onChange={(e) => onDurationChange(Number(e.target.value))}
            className="w-full accent-[#F59E0B]"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
            <span>15s</span>
            <span>30s</span>
            <span>45s</span>
            <span>60s</span>
          </div>
        </div>
      </section>

      <div className="h-px bg-hairline" />

      {/* Opus Visual Style Engine */}
      <section className="space-y-2">
        <span className="studio-label">2.5D Style Engine</span>
        <div className="grid grid-cols-2 gap-1.5">
          {Object.values(MOTION_STYLES).map((st) => {
            const active = st.id === styleId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onStyleChange(st.id)}
                className={`rounded-md border px-2.5 py-2 text-left transition ${
                  active
                    ? "border-amber-signal/70 bg-elevated text-ink"
                    : "border-hairline bg-obsidian text-muted hover:border-muted/40 hover:text-ink"
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: st.accentPrimary }}
                  />
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: st.accentSecondary }}
                  />
                </div>
                <div className="text-[11px] font-medium leading-tight">{st.name}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Voice Selector */}
      <section className="space-y-1.5">
        <label htmlFor="voice-select" className="studio-label">
          Narration Voice (Kokoro / Edge-TTS)
        </label>
        <select
          id="voice-select"
          value={voiceId}
          onChange={(e) => onVoiceChange(e.target.value)}
          className="studio-input text-xs"
        >
          {VOICE_PRESETS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label} · {v.provider}
            </option>
          ))}
        </select>
      </section>

      {/* Pipeline Actions */}
      <section className="mt-auto space-y-2 pt-2">
        <button
          id="run-full-pipeline-btn"
          type="button"
          onClick={onRunFullPipeline}
          disabled={isBusy || topic.trim().length < 4}
          className="studio-btn-primary w-full py-2.5 text-xs"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {busyStep ? busyStep : "Generate 2.5D Short"}
        </button>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            id="step-script-btn"
            type="button"
            onClick={onGenerateScript}
            disabled={isBusy}
            className="studio-btn-secondary px-2 py-1.5 text-[11px]"
            title="POST /api/v1/scripts/generate"
          >
            <Wand2 className="h-3 w-3" />
            Script
          </button>
          <button
            id="step-storyboard-btn"
            type="button"
            onClick={onGenerateStoryboard}
            disabled={isBusy}
            className="studio-btn-secondary px-2 py-1.5 text-[11px]"
            title="POST /api/v1/storyboard/generate"
          >
            <Layers className="h-3 w-3" />
            Scenes
          </button>
          <button
            id="step-voiceover-btn"
            type="button"
            onClick={onGenerateVoiceover}
            disabled={isBusy}
            className="studio-btn-secondary px-2 py-1.5 text-[11px]"
            title="POST /api/v1/audio/voiceover"
          >
            <AudioLines className="h-3 w-3" />
            Voice
          </button>
        </div>
      </section>
    </aside>
  );
};
