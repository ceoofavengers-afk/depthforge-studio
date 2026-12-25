"use client";

import React, { useState } from "react";
import { Camera, FileText, Image as ImageIcon, Layers, Subtitles, Volume2 } from "lucide-react";
import {
  CAPTION_PRESETS,
  TRANSITION_PRESETS,
  type CaptionStyle,
  type FocalArchetype,
  type Storyboard,
  type StoryboardScene,
  type TransitionType,
} from "@depthforge/shared";

interface ScriptStoryboardEditorProps {
  scriptText: string;
  storyboard: Storyboard;
  selectedSceneId: string;
  onScriptChange: (text: string) => void;
  onSelectScene: (id: string) => void;
  onUpdateScene: (sceneId: string, updater: (scene: StoryboardScene) => StoryboardScene) => void;
  onUpdateCaptionStyle: (style: CaptionStyle) => void;
  onGenerateDepthLayers?: (scene: StoryboardScene) => Promise<void>;
  generatingDepthSceneId?: string | null;
}

const ARCHETYPES: FocalArchetype[] = [
  "organ-pulse",
  "mechanical-gear",
  "orbital-sphere",
  "architectural-slice",
  "micro-molecule",
  "impact-wave",
  "signal-prism",
  "data-monolith",
];

export const ScriptStoryboardEditor: React.FC<ScriptStoryboardEditorProps> = ({
  scriptText,
  storyboard,
  selectedSceneId,
  onScriptChange,
  onSelectScene,
  onUpdateScene,
  onUpdateCaptionStyle,
  onGenerateDepthLayers,
  generatingDepthSceneId,
}) => {
  const [tab, setTab] = useState<"scenes" | "script" | "captions">("scenes");
  const activeScene =
    storyboard.scenes.find((s) => s.id === selectedSceneId) ?? storyboard.scenes[0];

  const heroLayer = activeScene?.layers.find((l) => l.kind === "subject") ?? activeScene?.layers[0];
  const camStart = activeScene?.cameraKeyframes[0];
  const camEnd = activeScene?.cameraKeyframes[activeScene.cameraKeyframes.length - 1];

  return (
    <aside className="flex h-full w-full flex-col bg-surface lg:w-[340px] lg:shrink-0 lg:border-l lg:border-hairline">
      {/* Tab switcher */}
      <div className="flex shrink-0 border-b border-hairline px-2 pt-2">
        {[
          { id: "scenes" as const, label: "Scenes", icon: Layers },
          { id: "script" as const, label: "Script", icon: FileText },
          { id: "captions" as const, label: "Captions", icon: Subtitles },
        ].map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              id={`inspector-tab-${id}`}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-medium transition ${
                active
                  ? "border-amber-signal text-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "script" && (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="script-editor-textarea" className="studio-label">
                  Full Narration Script
                </label>
                <span className="font-mono text-[10px] text-muted">
                  {scriptText.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>
              <textarea
                id="script-editor-textarea"
                rows={12}
                value={scriptText}
                onChange={(e) => onScriptChange(e.target.value)}
                className="studio-input resize-none font-sans leading-relaxed"
              />
            </div>
            <p className="text-[11px] leading-relaxed text-muted">
              Edit the narration and click <strong className="text-ink">Scenes</strong> or{" "}
              <strong className="text-ink">Voice</strong> on the left rail to re-time your 2.5D
              storyboard and regenerate Whisper word-level timestamps.
            </p>
          </div>
        )}

        {tab === "scenes" && activeScene && (
          <div className="space-y-5">
            {/* Scene selector pills */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              {storyboard.scenes.map((sc, i) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(sc.id)}
                  className={`shrink-0 rounded border px-2.5 py-1 font-mono text-[11px] transition ${
                    sc.id === activeScene.id
                      ? "border-amber-signal/70 bg-elevated text-amber-signal"
                      : "border-hairline bg-obsidian text-muted hover:text-ink"
                  }`}
                >
                  S0{i + 1}
                </button>
              ))}
            </div>

            {/* Title & Narration */}
            <div className="space-y-3">
              <div>
                <label className="studio-label mb-1">Scene Title</label>
                <input
                  value={activeScene.title}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({ ...sc, title: e.target.value }))
                  }
                  className="studio-input text-xs"
                />
              </div>
              <div>
                <label className="studio-label mb-1">Narration Line</label>
                <textarea
                  rows={3}
                  value={activeScene.narration}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({ ...sc, narration: e.target.value }))
                  }
                  className="studio-input resize-none text-xs leading-relaxed"
                />
              </div>
            </div>

            <div className="h-px bg-hairline" />

            {/* 2.5D Focal Subject & Transition */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="studio-label mb-1">Focal Subject</label>
                <select
                  value={heroLayer?.archetype ?? "orbital-sphere"}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({
                      ...sc,
                      layers: sc.layers.map((l) =>
                        l.id === heroLayer?.id
                          ? { ...l, archetype: e.target.value as FocalArchetype }
                          : l
                      ),
                    }))
                  }
                  className="studio-input text-xs"
                >
                  {ARCHETYPES.map((arch) => (
                    <option key={arch} value={arch}>
                      {arch}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="studio-label mb-1">Transition</label>
                <select
                  value={activeScene.transition.type}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({
                      ...sc,
                      transition: {
                        ...sc.transition,
                        type: e.target.value as TransitionType,
                      },
                    }))
                  }
                  className="studio-input text-xs"
                >
                  {TRANSITION_PRESETS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* SFX Cue Selector & AI Depth-Map Generator */}
            <div className="space-y-2.5">
              <div>
                <label className="studio-label mb-1 flex items-center gap-1.5">
                  <Volume2 className="h-3 w-3 text-amber-signal" />
                  Scene SFX Cue (FFmpeg Bus)
                </label>
                <select
                  value={activeScene.sfxCue}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({
                      ...sc,
                      sfxCue: e.target.value as StoryboardScene["sfxCue"],
                    }))
                  }
                  className="studio-input text-xs"
                >
                  {["whoosh", "bass-drop", "heartbeat", "tick", "shutter", "riser", "none"].map((cue) => (
                    <option key={cue} value={cue}>
                      {cue}
                    </option>
                  ))}
                </select>
              </div>

              {onGenerateDepthLayers && (
                <div className="space-y-2">
                  <button
                    id="generate-depth-layers-btn"
                    type="button"
                    disabled={generatingDepthSceneId === activeScene.id}
                    onClick={() => void onGenerateDepthLayers(activeScene)}
                    className="studio-btn-secondary w-full py-2 text-xs"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-teal-signal" />
                    {generatingDepthSceneId === activeScene.id
                      ? "Generating Art & Depth Map…"
                      : "Generate Flux/SDXL + Depth Map"}
                  </button>

                  {heroLayer?.imageUrl && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="overflow-hidden rounded border border-hairline bg-obsidian">
                        <img
                          src={heroLayer.imageUrl}
                          alt="Generated color layer"
                          className="aspect-[9/16] w-full object-cover"
                        />
                        <div className="px-1.5 py-0.5 font-mono text-[9px] text-muted">
                          RGB LAYER
                        </div>
                      </div>
                      {heroLayer.depthMapUrl && (
                        <div className="overflow-hidden rounded border border-hairline bg-obsidian">
                          <img
                            src={heroLayer.depthMapUrl}
                            alt="Generated depth map"
                            className="aspect-[9/16] w-full object-cover"
                          />
                          <div className="px-1.5 py-0.5 font-mono text-[9px] text-muted">
                            DEPTH MAP
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Volumetric Lighting & Duration */}
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="studio-label">Duration</span>
                  <span className="font-mono text-[11px] text-ink">
                    {activeScene.durationSec.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={14}
                  step={0.2}
                  value={activeScene.durationSec}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({
                      ...sc,
                      durationSec: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#F59E0B]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="studio-label">Volumetric God Rays</span>
                  <span className="font-mono text-[11px] text-teal-signal">
                    {Math.round(activeScene.lighting.godRayOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={activeScene.lighting.godRayOpacity}
                  onChange={(e) =>
                    onUpdateScene(activeScene.id, (sc) => ({
                      ...sc,
                      lighting: {
                        ...sc.lighting,
                        godRayOpacity: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#22D3EE]"
                />
              </div>
            </div>

            <div className="h-px bg-hairline" />

            {/* Camera Keyframe Rig Summary */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                <Camera className="h-3.5 w-3.5 text-teal-signal" />
                <span>Camera Dolly Rig</span>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="rounded border border-hairline bg-obsidian p-2">
                  <div className="mb-1 text-[9px] text-muted">START KEYFRAME</div>
                  <div className="text-ink">
                    Z {camStart?.z.toFixed(1)} · FOV {camStart?.fov}
                  </div>
                  <div className="text-muted">
                    X {camStart?.x.toFixed(1)} · Y {camStart?.y.toFixed(1)}
                  </div>
                </div>
                <div className="rounded border border-hairline bg-obsidian p-2">
                  <div className="mb-1 text-[9px] text-muted">END KEYFRAME</div>
                  <div className="text-ink">
                    Z {camEnd?.z.toFixed(1)} · FOV {camEnd?.fov}
                  </div>
                  <div className="text-muted">
                    X {camEnd?.x.toFixed(1)} · Y {camEnd?.y.toFixed(1)}
                  </div>
                </div>
              </div>
              <label className="studio-label mb-1">End Dolly Distance (Z)</label>
              <input
                type="range"
                min={3.4}
                max={8.5}
                step={0.1}
                value={camEnd?.z ?? 5}
                onChange={(e) => {
                  const newZ = Number(e.target.value);
                  onUpdateScene(activeScene.id, (sc) => {
                    const nextKfs = [...sc.cameraKeyframes];
                    nextKfs[nextKfs.length - 1] = {
                      ...nextKfs[nextKfs.length - 1],
                      z: newZ,
                    };
                    return { ...sc, cameraKeyframes: nextKfs };
                  });
                }}
                className="w-full accent-[#22D3EE]"
              />
            </div>

            {/* Depth Layers List */}
            <div className="space-y-1.5">
              <span className="studio-label">2.5D Depth Stack</span>
              {activeScene.layers.map((layer) => (
                <div
                  key={layer.id}
                  className="flex items-center justify-between rounded border border-hairline bg-obsidian px-2.5 py-2 text-[11px]"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: layer.primaryColor }}
                    />
                    <span className="truncate text-ink">{layer.name}</span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-muted">
                    Z {layer.zDepth.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "captions" && (
          <div className="space-y-5">
            <div className="space-y-2">
              <span className="studio-label">Caption Preset</span>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(CAPTION_PRESETS).map((preset) => {
                  const active = storyboard.captionStyle.preset === preset.preset;
                  return (
                    <button
                      key={preset.preset}
                      type="button"
                      onClick={() => onUpdateCaptionStyle(preset)}
                      className={`rounded-md border px-2.5 py-2 text-left transition ${
                        active
                          ? "border-amber-signal/70 bg-elevated"
                          : "border-hairline bg-obsidian hover:border-muted/40"
                      }`}
                    >
                      <div
                        className="font-caption text-xs font-black tracking-wide"
                        style={{ color: preset.activeColor }}
                      >
                        {preset.uppercase ? "POP WORD" : "Pop Word"}
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-muted">{preset.preset}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between">
                  <span className="studio-label">Font Size</span>
                  <span className="font-mono text-[11px] text-ink">
                    {storyboard.captionStyle.fontSizePx}px
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={88}
                  step={2}
                  value={storyboard.captionStyle.fontSizePx}
                  onChange={(e) =>
                    onUpdateCaptionStyle({
                      ...storyboard.captionStyle,
                      fontSizePx: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#F59E0B]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span className="studio-label">Words Per Chunk</span>
                  <span className="font-mono text-[11px] text-ink">
                    {storyboard.captionStyle.wordsPerChunk}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={storyboard.captionStyle.wordsPerChunk}
                  onChange={(e) =>
                    onUpdateCaptionStyle({
                      ...storyboard.captionStyle,
                      wordsPerChunk: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#F59E0B]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span className="studio-label">Vertical Position</span>
                  <span className="font-mono text-[11px] text-ink">
                    {storyboard.captionStyle.yOffsetPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={52}
                  max={76}
                  step={1}
                  value={storyboard.captionStyle.yOffsetPct}
                  onChange={(e) =>
                    onUpdateCaptionStyle({
                      ...storyboard.captionStyle,
                      yOffsetPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#22D3EE]"
                />
              </div>

              <div className="flex items-center justify-between rounded border border-hairline bg-obsidian px-3 py-2">
                <span className="text-xs text-ink">Uppercase Kinetic Style</span>
                <input
                  type="checkbox"
                  checked={storyboard.captionStyle.uppercase}
                  onChange={(e) =>
                    onUpdateCaptionStyle({
                      ...storyboard.captionStyle,
                      uppercase: e.target.checked,
                    })
                  }
                  className="accent-[#F59E0B]"
                />
              </div>

              <div className="flex items-center justify-between rounded border border-hairline bg-obsidian px-3 py-2">
                <span className="text-xs text-ink">Spring Pop Animation</span>
                <input
                  type="checkbox"
                  checked={storyboard.captionStyle.popSpring}
                  onChange={(e) =>
                    onUpdateCaptionStyle({
                      ...storyboard.captionStyle,
                      popSpring: e.target.checked,
                    })
                  }
                  className="accent-[#F59E0B]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
