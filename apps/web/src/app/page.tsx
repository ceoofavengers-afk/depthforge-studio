"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, PlaySquare, Sliders, Sparkles } from "lucide-react";
import {
  buildEstimatedWordTimestamps,
  DEMO_STORYBOARD,
  DEMO_TOPIC,
  type CaptionStyle,
  type PlatformPreset,
  type RenderJob,
  type Storyboard,
  type StoryboardScene,
  type VideoFps,
  type VisualStyleId,
} from "@depthforge/shared";
import dynamic from "next/dynamic";
import { StudioHeader, type StudioMode } from "@/components/StudioHeader";
import { PromptPanel, type ScriptTone } from "@/components/PromptPanel";
import { ScriptStoryboardEditor } from "@/components/ScriptStoryboardEditor";
import { RenderQueueModal } from "@/components/RenderQueueModal";
import { HiggsfieldStudio } from "@/components/HiggsfieldStudio";
import { AutonomousDirector } from "@/components/AutonomousDirector";

const PreviewStage = dynamic(
  () => import("@/components/PreviewStage").then((mod) => mod.PreviewStage),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-w-0 flex-1 items-center justify-center bg-obsidian p-6">
        <div className="flex aspect-[9/16] h-[min(64vh,640px)] flex-col items-center justify-center gap-3 rounded-[22px] border border-hairline bg-[#090b10] font-mono text-xs text-muted">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-hairline border-t-amber-signal" />
          <span>Loading 9:16 2.5D Preview Engine…</span>
        </div>
      </main>
    ),
  }
);
import {
  apiGenerateDepthLayers,
  apiGenerateScript,
  apiGenerateStoryboard,
  apiGenerateVoiceover,
  apiGetJob,
  apiStartRender,
  checkApiHealth,
} from "@/lib/api-client";

export default function DepthForgeStudioPage() {
  const [topic, setTopic] = useState(DEMO_TOPIC);
  const [tone, setTone] = useState<ScriptTone>("curiosity-shock");
  const [targetDurationSec, setTargetDurationSec] = useState(30);
  const [voiceId, setVoiceId] = useState("am_michael");
  const [storyboard, setStoryboard] = useState<Storyboard>(DEMO_STORYBOARD);
  const [scriptText, setScriptText] = useState(() =>
    DEMO_STORYBOARD.scenes.map((s) => s.narration).join(" ")
  );
  const [words, setWords] = useState(DEMO_STORYBOARD.words);
  const [audioUrl, setAudioUrl] = useState<string | undefined>(undefined);
  const [selectedSceneId, setSelectedSceneId] = useState(DEMO_STORYBOARD.scenes[0].id);
  const [showSafeAreas, setShowSafeAreas] = useState(false);

  const [apiOnline, setApiOnline] = useState(false);
  const [queueBackend, setQueueBackend] = useState<string | undefined>(undefined);
  const [busyStep, setBusyStep] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<RenderJob | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isQueuingRender, setIsQueuingRender] = useState(false);
  const [generatingDepthSceneId, setGeneratingDepthSceneId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"preview" | "prompt" | "edit">("preview");
  const [studioMode, setStudioMode] = useState<StudioMode>("director");
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  } | null>(null);

  useEffect(() => {
    void checkApiHealth().then((status) => {
      setApiOnline(status.online);
      setQueueBackend(status.queueBackend);
    });
  }, []);

  useEffect(() => {
    // Support manifest shortcut URLs like /?view=prompt or /?view=preview
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    if (view === "prompt" || view === "edit" || view === "preview") {
      setMobileTab(view);
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(
        event as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
        }
      );
    };
    const handleAppInstalled = () => setInstallPrompt(null);

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  // Poll GET /api/v1/jobs/:id while a render job is active
  useEffect(() => {
    if (!activeJob || activeJob.status === "completed" || activeJob.status === "failed") {
      return;
    }
    const timer = window.setInterval(() => {
      void apiGetJob(activeJob.id)
        .then((next) => setActiveJob(next))
        .catch(() => {
          // keep polling briefly
        });
    }, 550);
    return () => window.clearInterval(timer);
  }, [activeJob]);

  const recalcSceneTimings = useCallback((scenes: StoryboardScene[]) => {
    let cursor = 0;
    return scenes.map((sc, idx) => {
      const updated = { ...sc, order: idx, startSec: Number(cursor.toFixed(2)) };
      cursor += sc.durationSec;
      return updated;
    });
  }, []);

  const handleUpdateScene = (
    sceneId: string,
    updater: (scene: StoryboardScene) => StoryboardScene
  ) => {
    setStoryboard((prev) => {
      const nextScenes = recalcSceneTimings(
        prev.scenes.map((sc) => (sc.id === sceneId ? updater(sc) : sc))
      );
      const nextWords = nextScenes.flatMap((sc) =>
        buildEstimatedWordTimestamps(sc.narration, sc.startSec, sc.durationSec)
      );
      setWords(nextWords);
      setScriptText(nextScenes.map((s) => s.narration).join(" "));
      return {
        ...prev,
        scenes: nextScenes,
        totalDurationSec: Number(nextScenes.reduce((s, sc) => s + sc.durationSec, 0).toFixed(2)),
        words: nextWords,
      };
    });
  };

  const handleStyleChange = (style: VisualStyleId) => {
    setStoryboard((prev) => ({ ...prev, style }));
  };

  const handleFpsChange = (fps: VideoFps) => {
    setStoryboard((prev) => ({ ...prev, fps }));
  };

  const handlePlatformChange = (platform: PlatformPreset) => {
    setStoryboard((prev) => ({ ...prev, platform }));
  };

  const handleUpdateCaptionStyle = (captionStyle: CaptionStyle) => {
    setStoryboard((prev) => ({ ...prev, captionStyle }));
  };

  const handleGenerateScript = async () => {
    setBusyStep("Writing viral script…");
    try {
      const scr = await apiGenerateScript({
        topic,
        targetDurationSec,
        tone,
        includeCta: true,
      });
      setScriptText(scr.fullNarration);
      setStoryboard((prev) => ({ ...prev, title: scr.title }));
    } finally {
      setBusyStep(null);
    }
  };

  const handleGenerateStoryboard = async (overrideScript?: string) => {
    const text = overrideScript ?? scriptText;
    setBusyStep("Building 2.5D scenes…");
    try {
      const sb = await apiGenerateStoryboard({
        script: text,
        title: storyboard.title,
        style: storyboard.style,
        fps: storyboard.fps,
        platform: storyboard.platform,
        targetDurationSec,
      });
      setStoryboard(sb);
      setWords(sb.words);
      setSelectedSceneId(sb.scenes[0]?.id ?? "");
      return sb;
    } finally {
      setBusyStep(null);
    }
  };

  const handleGenerateVoiceover = async (overrideScript?: string) => {
    const text = overrideScript ?? scriptText;
    setBusyStep("Synthesizing voiceover…");
    try {
      const vo = await apiGenerateVoiceover({
        script: text,
        voice: voiceId,
        provider: "auto",
        speed: 1.06,
      });
      if (vo.audioUrl) setAudioUrl(vo.audioUrl);
      if (vo.words.length) setWords(vo.words);
      return vo;
    } finally {
      setBusyStep(null);
    }
  };

  const handleRunFullPipeline = async () => {
    try {
      setBusyStep("1/3 Viral script…");
      const scr = await apiGenerateScript({
        topic,
        targetDurationSec,
        tone,
        includeCta: true,
      });
      setScriptText(scr.fullNarration);

      setBusyStep("2/3 Voiceover & Whisper…");
      const vo = await apiGenerateVoiceover({
        script: scr.fullNarration,
        voice: voiceId,
        provider: "auto",
        speed: 1.06,
      });
      if (vo.audioUrl) setAudioUrl(vo.audioUrl);

      setBusyStep("3/3 2.5D storyboard…");
      const sb = await apiGenerateStoryboard({
        script: scr.fullNarration,
        title: scr.title,
        style: storyboard.style,
        fps: storyboard.fps,
        platform: storyboard.platform,
        targetDurationSec: vo.durationSec,
        words: vo.words,
      });
      setStoryboard({ ...sb, audioUrl: vo.audioUrl || undefined });
      setWords(vo.words.length ? vo.words : sb.words);
      setSelectedSceneId(sb.scenes[0]?.id ?? "");
    } finally {
      setBusyStep(null);
    }
  };

  const handleGenerateDepthLayers = async (scene: StoryboardScene) => {
    setGeneratingDepthSceneId(scene.id);
    try {
      const assets = await apiGenerateDepthLayers({
        prompt: scene.visualPrompt,
        style: storyboard.style,
        imageProvider: "auto",
        depthProvider: "auto",
        sceneId: scene.id,
        seed: scene.seed,
        width: 1080,
        height: 1920,
      });
      handleUpdateScene(scene.id, (sc) => ({
        ...sc,
        layers: sc.layers.map((layer) =>
          layer.kind === "subject"
            ? { ...layer, imageUrl: assets.imageUrl, depthMapUrl: assets.depthMapUrl }
            : layer
        ),
      }));
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : "Depth layer generation failed.");
    } finally {
      setGeneratingDepthSceneId(null);
    }
  };

  const handleExportMp4 = async () => {
    setRenderError(null);
    setIsQueuingRender(true);
    try {
      const job = await apiStartRender({
        storyboard: { ...storyboard, words, audioUrl },
        audioUrl,
        backgroundMusic: {
          mood: "cinematic-tension",
          gainDb: -14,
          duckingEnabled: true,
          duckingThreshold: 0.03,
          duckingRatio: 6,
          duckingAttackMs: 20,
          duckingReleaseMs: 320,
          fadeOutSec: 1.4,
        },
        enableSfx: true,
        sfxGainDb: -4,
        words,
        codec: "h264",
        crf: 18,
        includeSafeAreaGuides: showSafeAreas,
      });
      setActiveJob(job);
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : "Failed to queue render job.");
    } finally {
      setIsQueuingRender(false);
    }
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-obsidian text-ink">
      <StudioHeader
        studioMode={studioMode}
        onStudioModeChange={setStudioMode}
        title={storyboard.title}
        fps={storyboard.fps}
        platform={storyboard.platform}
        showSafeAreas={showSafeAreas}
        apiOnline={apiOnline}
        queueBackend={queueBackend}
        canInstallPwa={Boolean(installPrompt)}
        onInstallPwa={() => void handleInstallPwa()}
        onTitleChange={(title) => setStoryboard((prev) => ({ ...prev, title }))}
        onFpsChange={handleFpsChange}
        onPlatformChange={handlePlatformChange}
        onToggleSafeAreas={() => setShowSafeAreas((v) => !v)}
        onExportMp4={() => void handleExportMp4()}
        isRendering={isQueuingRender}
      />

      {studioMode === "director" ? (
        <AutonomousDirector />
      ) : studioMode === "ai-video" ? (
        <HiggsfieldStudio />
      ) : (
        <>
          <div className="flex min-h-0 flex-1 overflow-hidden lg:flex-row">
            <div
              className={`${
                mobileTab === "prompt" ? "flex" : "hidden"
              } min-h-0 w-full flex-1 lg:flex lg:w-auto lg:flex-none`}
            >
              <PromptPanel
                topic={topic}
                tone={tone}
                targetDurationSec={targetDurationSec}
                styleId={storyboard.style}
                voiceId={voiceId}
                busyStep={busyStep}
                onTopicChange={setTopic}
                onToneChange={setTone}
                onDurationChange={setTargetDurationSec}
                onStyleChange={handleStyleChange}
                onVoiceChange={setVoiceId}
                onRunFullPipeline={() => {
                  void handleRunFullPipeline().then(() => setMobileTab("preview"));
                }}
                onGenerateScript={() => void handleGenerateScript()}
                onGenerateStoryboard={() => {
                  void handleGenerateStoryboard().then(() => setMobileTab("preview"));
                }}
                onGenerateVoiceover={() => void handleGenerateVoiceover()}
              />
            </div>

            <div
              className={`${
                mobileTab === "preview" ? "flex" : "hidden"
              } min-h-0 min-w-0 flex-1 flex-col lg:flex`}
            >
              <PreviewStage
                storyboard={storyboard}
                words={words}
                audioUrl={audioUrl}
                showSafeAreas={showSafeAreas}
                selectedSceneId={selectedSceneId}
                onSelectScene={setSelectedSceneId}
              />
            </div>

            <div
              className={`${
                mobileTab === "edit" ? "flex" : "hidden"
              } min-h-0 w-full flex-1 lg:flex lg:w-auto lg:flex-none`}
            >
              <ScriptStoryboardEditor
                scriptText={scriptText}
                storyboard={storyboard}
                selectedSceneId={selectedSceneId}
                onScriptChange={setScriptText}
                onSelectScene={setSelectedSceneId}
                onUpdateScene={handleUpdateScene}
                onUpdateCaptionStyle={handleUpdateCaptionStyle}
                onGenerateDepthLayers={handleGenerateDepthLayers}
                generatingDepthSceneId={generatingDepthSceneId}
              />
            </div>
          </div>

          {/* Native-style mobile bottom navigation */}
          <nav
            aria-label="Mobile studio navigation"
            className="pb-safe shrink-0 border-t border-hairline bg-surface lg:hidden"
          >
            <div className="grid h-14 grid-cols-4">
              {[
                { id: "preview" as const, label: "Preview", icon: PlaySquare },
                { id: "prompt" as const, label: "Prompt", icon: Sparkles },
                { id: "edit" as const, label: "Edit", icon: Sliders },
              ].map(({ id, label, icon: Icon }) => {
                const active = mobileTab === id;
                return (
                  <button
                    key={id}
                    id={`mobile-tab-${id}`}
                    type="button"
                    onClick={() => setMobileTab(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
                      active ? "text-amber-signal" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
              <button
                id="mobile-tab-export"
                type="button"
                disabled={isQueuingRender}
                onClick={() => void handleExportMp4()}
                className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-teal-signal transition active:scale-95 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>{isQueuingRender ? "Queuing…" : "Export"}</span>
              </button>
            </div>
          </nav>

          <RenderQueueModal
            job={activeJob}
            error={renderError}
            onClose={() => {
              setActiveJob(null);
              setRenderError(null);
            }}
          />
        </>
      )}
    </div>
  );
}
