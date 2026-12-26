"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bot,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileJson,
  Film,
  ImagePlus,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from "lucide-react";
import {
  AI_VIDEO_MODELS,
  CAMERA_PRESETS,
  LOOK_PRESETS,
  type VideoAspectRatio,
} from "@/lib/ai-video-models";
import type { DirectorPlanResponse, DirectorShotPlan } from "@/app/api/ai-director/route";

export interface DirectorShotState extends DirectorShotPlan {
  status: "plan" | "queued" | "generating" | "completed" | "failed";
  progress: number;
  statusMessage?: string;
  videoUrl?: string;
  provider?: "fal" | "replicate";
  statusUrl?: string;
  responseUrl?: string;
  replicatePredictionId?: string;
  startFrameDataUrl?: string;
  error?: string;
}

interface DirectorProject {
  id: string;
  title: string;
  logline: string;
  visualAnchor: string;
  aspectRatio: VideoAspectRatio;
  lookId: string;
  providerUsed: string;
  shots: DirectorShotState[];
}

const STORAGE_KEY = "depthforge:director-project:v1";

const FILM_IDEAS = [
  "A lone deep-sea diver discovering a sunken marble city illuminated by glowing bioluminescent jellyfish",
  "A futuristic street courier racing across rain-slicked neon Tokyo rooftops at midnight",
  "A quiet samurai standing on a windy volcanic ridge as a total solar eclipse darkens the sky",
  "Macro cinematic journey through the golden spinning gears of a luxury mechanical watch shattering in slow motion",
];

const SAMPLE_PROJECT: DirectorProject = {
  id: "demo-sunken-city",
  title: "Below the Luminous Trench",
  logline: "A 4-shot autonomous Cinema 35mm short following a lone diver into a glowing forgotten city.",
  visualAnchor: "Cinema 35mm · Deep abyssal slate, amber headlamp shafts, cyan bioluminescence",
  aspectRatio: "9:16",
  lookId: "cinema-raw",
  providerUsed: "autonomous-director-local",
  shots: [
    {
      id: "demo-s1",
      order: 0,
      role: "HOOK",
      title: "Descent Into Glow",
      prompt:
        "Extreme dramatic opening frame of a lone deep-sea diver plunging through suspended abyssal silt toward faint cyan temple arches far below, powerful amber helmet beam cutting through darkness, shot on 35mm anamorphic cinema lens.",
      narration: "Three miles beneath the surface, the ocean floor suddenly lit up.",
      cameraId: "crash-zoom-in",
      lookId: "cinema-raw",
      durationSec: 5,
      sfx: "bass-drop",
      transition: "zoom",
      status: "plan",
      progress: 0,
    },
    {
      id: "demo-s2",
      order: 1,
      role: "ESTABLISH",
      title: "Sunken Colonnade",
      prompt:
        "Sweeping wide establishing cinema shot revealing colossal submerged marble pillars draped in shimmering bioluminescent coral, diver silhouetted tiny in the foreground, volumetric caustic rays rippling across stone.",
      narration: "No map showed these walls — and no current had worn them away.",
      cameraId: "crane-up",
      lookId: "cinema-raw",
      durationSec: 5,
      sfx: "whoosh",
      transition: "whip",
      status: "plan",
      progress: 0,
    },
    {
      id: "demo-s3",
      order: 2,
      role: "TWIST",
      title: "Frozen Pulse",
      prompt:
        "Surreal slow-motion reveal of thousands of translucent glowing jellyfish erupting upward in unison around the diver, swirling electric cyan reflections dancing across the glass diving visor.",
      narration: "Then every light in the ruins breathed at the exact same second.",
      cameraId: "bullet-time",
      lookId: "cinema-raw",
      durationSec: 6,
      sfx: "shutter",
      transition: "zoom",
      status: "plan",
      progress: 0,
    },
    {
      id: "demo-s4",
      order: 3,
      role: "OUTRO",
      title: "The Gate Opens",
      prompt:
        "Calm closing shot of an ancient carved archway glowing warmly from inside as floating plankton drift slowly past the lens, diver hovering motionless at the threshold.",
      narration: "Some discoveries weren't buried. They were waiting.",
      cameraId: "orbit-360",
      lookId: "cinema-raw",
      durationSec: 5,
      sfx: "riser",
      transition: "fade",
      status: "plan",
      progress: 0,
    },
  ],
};

function compressImage(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const ROLE_COLORS: Record<DirectorShotPlan["role"], string> = {
  HOOK: "text-amber-signal border-amber-signal/50 bg-amber-signal/10",
  ESTABLISH: "text-teal-signal border-teal-signal/50 bg-teal-signal/10",
  ACTION: "text-orange-300 border-orange-400/40 bg-orange-500/10",
  TWIST: "text-sky-300 border-sky-400/40 bg-sky-500/10",
  CLIMAX: "text-rose-300 border-rose-400/40 bg-rose-500/10",
  OUTRO: "text-emerald-300 border-emerald-400/40 bg-emerald-500/10",
};

export const AutonomousDirector: React.FC = () => {
  const [idea, setIdea] = useState(FILM_IDEAS[0]);
  const [targetDurationSec, setTargetDurationSec] = useState(30);
  const [pacing, setPacing] = useState<"viral-fast" | "trailer-punch" | "cinematic-slow">("viral-fast");
  const [lookId, setLookId] = useState("cinema-raw");
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [modelId, setModelId] = useState(AI_VIDEO_MODELS[0].id);

  const [project, setProject] = useState<DirectorProject>(SAMPLE_PROJECT);
  const [activeShotId, setActiveShotId] = useState<string>(SAMPLE_PROJECT.shots[0].id);
  const [isPlanning, setIsPlanning] = useState(false);
  const [enhancingShotId, setEnhancingShotId] = useState<string | null>(null);
  const [isAutoQueueRunning, setIsAutoQueueRunning] = useState(false);
  const stopQueueRef = useRef(false);

  const [isPlayingSequence, setIsPlayingSequence] = useState(false);
  const [voiceoverEnabled, setVoiceoverEnabled] = useState(false);
  const [mobilePane, setMobilePane] = useState<"stage" | "brief" | "shots">("stage");
  const [toast, setToast] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  // Server & BYOK keys
  const [serverKeys, setServerKeys] = useState({
    falConfigured: false,
    replicateConfigured: false,
    openaiConfigured: false,
    geminiConfigured: false,
  });
  const [falKey, setFalKey] = useState("");
  const [repToken, setRepToken] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [showKeyModal, setShowKeyModal] = useState(false);

  const selectedModel = AI_VIDEO_MODELS.find((m) => m.id === modelId) ?? AI_VIDEO_MODELS[0];
  const activeShotIndex = Math.max(
    0,
    project.shots.findIndex((s) => s.id === activeShotId)
  );
  const activeShot = project.shots[activeShotIndex] ?? project.shots[0];
  const completedCount = useMemo(
    () => project.shots.filter((s) => s.status === "completed" && s.videoUrl).length,
    [project.shots]
  );
  const totalSec = useMemo(
    () => project.shots.reduce((sum, s) => sum + s.durationSec, 0),
    [project.shots]
  );

  const hasVideoKey =
    selectedModel.provider === "fal"
      ? serverKeys.falConfigured || Boolean(falKey.trim())
      : serverKeys.replicateConfigured || Boolean(repToken.trim());

  const showToast = useCallback((text: string, kind: "info" | "error" = "info") => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  // Hydrate server status, session keys & saved project
  useEffect(() => {
    void Promise.all([
      fetch("/api/ai-video").then((r) => r.json()).catch(() => ({})),
      fetch("/api/ai-director").then((r) => r.json()).catch(() => ({})),
    ]).then(([vid, dir]) => {
      setServerKeys({
        falConfigured: Boolean(vid?.falConfigured),
        replicateConfigured: Boolean(vid?.replicateConfigured),
        openaiConfigured: Boolean(dir?.openaiConfigured),
        geminiConfigured: Boolean(dir?.geminiConfigured),
      });
    });

    try {
      setFalKey(window.sessionStorage.getItem("df:fal_key") ?? "");
      setRepToken(window.sessionStorage.getItem("df:rep_token") ?? "");
      setOpenaiKey(window.sessionStorage.getItem("df:openai_key") ?? "");
      setGeminiKey(window.sessionStorage.getItem("df:gemini_key") ?? "");
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DirectorProject;
        if (parsed?.shots?.length) {
          setProject(parsed);
          setActiveShotId(parsed.shots[0].id);
          setAspectRatio(parsed.aspectRatio);
          setLookId(parsed.lookId);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore
    }
  }, [project]);

  // Sequence narration preview via browser SpeechSynthesis
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (!isPlayingSequence || !voiceoverEnabled || !activeShot?.narration) {
      window.speechSynthesis.cancel();
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(activeShot.narration);
    utt.rate = 1.04;
    utt.pitch = 0.96;
    window.speechSynthesis.speak(utt);
    return () => window.speechSynthesis.cancel();
  }, [isPlayingSequence, voiceoverEnabled, activeShot?.id, activeShot?.narration]);

  // Auto-advance shots during preview sequence when active shot has no <video>
  useEffect(() => {
    if (!isPlayingSequence || !activeShot) return;
    if (activeShot.videoUrl) return; // <video onEnded> handles real clips
    const timer = window.setTimeout(() => {
      const nextIdx = activeShotIndex + 1;
      if (nextIdx < project.shots.length) {
        setActiveShotId(project.shots[nextIdx].id);
      } else {
        setIsPlayingSequence(false);
        setActiveShotId(project.shots[0].id);
      }
    }, Math.max(2500, activeShot.durationSec * 850));
    return () => window.clearTimeout(timer);
  }, [isPlayingSequence, activeShot, activeShotIndex, project.shots]);

  // Background polling for any queued/generating shots
  useEffect(() => {
    const pending = project.shots.filter((s) => s.status === "queued" || s.status === "generating");
    if (pending.length === 0) return;

    const timer = window.setInterval(() => {
      for (const shot of pending) {
        if (!shot.provider) continue;
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (shot.provider === "fal" && falKey.trim()) headers["x-fal-key"] = falKey.trim();
        if (shot.provider === "replicate" && repToken.trim()) headers["x-replicate-token"] = repToken.trim();

        void fetch("/api/ai-video/status", {
          method: "POST",
          headers,
          body: JSON.stringify({
            provider: shot.provider,
            statusUrl: shot.statusUrl,
            responseUrl: shot.responseUrl,
            replicatePredictionId: shot.replicatePredictionId,
          }),
        })
          .then((r) => r.json())
          .then(
            (data: {
              status?: DirectorShotState["status"];
              progress?: number;
              statusMessage?: string;
              videoUrl?: string;
              error?: string;
            }) => {
              if (!data.status) return;
              setProject((prev) => ({
                ...prev,
                shots: prev.shots.map((item) =>
                  item.id === shot.id
                    ? {
                        ...item,
                        status: data.status!,
                        progress: data.progress ?? item.progress,
                        statusMessage: data.statusMessage ?? item.statusMessage,
                        videoUrl: data.videoUrl ?? item.videoUrl,
                        error: data.error ?? item.error,
                      }
                    : item
                ),
              }));
            }
          )
          .catch(() => {});
      }
    }, 3200);

    return () => window.clearInterval(timer);
  }, [project.shots, falKey, repToken]);

  // Keyboard shortcuts (Space = Play/Pause sequence)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";
      if (!typing && e.code === "Space") {
        e.preventDefault();
        setIsPlayingSequence((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updateShot = (shotId: string, updater: (shot: DirectorShotState) => DirectorShotState) => {
    setProject((prev) => ({
      ...prev,
      shots: prev.shots.map((s) => (s.id === shotId ? updater(s) : s)),
    }));
  };

  const handleSaveKeys = () => {
    try {
      window.sessionStorage.setItem("df:fal_key", falKey.trim());
      window.sessionStorage.setItem("df:rep_token", repToken.trim());
      window.sessionStorage.setItem("df:openai_key", openaiKey.trim());
      window.sessionStorage.setItem("df:gemini_key", geminiKey.trim());
    } catch {
      // ignore
    }
    setShowKeyModal(false);
    showToast("API keys saved for this browser session.");
  };

  const handleAutoDirect = async (autoRenderAfter = false) => {
    if (idea.trim().length < 4) return;
    setIsPlanning(true);
    setIsPlayingSequence(false);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (openaiKey.trim()) headers["x-openai-key"] = openaiKey.trim();
      if (geminiKey.trim()) headers["x-gemini-key"] = geminiKey.trim();

      const res = await fetch("/api/ai-director", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "plan",
          idea,
          aspectRatio,
          totalDurationSec: targetDurationSec,
          pacing,
          lookId,
        }),
      });
      const plan = (await res.json()) as DirectorPlanResponse & { error?: string };
      if (!res.ok || !plan.shots?.length) {
        showToast(plan.error || "Failed to generate production plan.", "error");
        return;
      }

      const nextShots: DirectorShotState[] = plan.shots.map((s) => ({
        ...s,
        status: "plan",
        progress: 0,
      }));
      const nextProject: DirectorProject = {
        id: plan.id,
        title: plan.title,
        logline: plan.logline,
        visualAnchor: plan.visualAnchor,
        aspectRatio: plan.aspectRatio,
        lookId: plan.lookId,
        providerUsed: plan.providerUsed,
        shots: nextShots,
      };
      setProject(nextProject);
      setActiveShotId(nextShots[0].id);
      setMobilePane("stage");
      showToast(`Directed ${nextShots.length} shots (${plan.providerUsed}).`);

      if (autoRenderAfter) {
        if (!hasVideoKey) {
          setShowKeyModal(true);
          showToast("Plan ready! Connect a fal.ai or Replicate key to render video clips.", "info");
        } else {
          void submitBatchRender(nextShots);
        }
      }
    } catch {
      showToast("Network error while planning shots.", "error");
    } finally {
      setIsPlanning(false);
    }
  };

  const handleEnhanceShot = async (shot: DirectorShotState) => {
    setEnhancingShotId(shot.id);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (openaiKey.trim()) headers["x-openai-key"] = openaiKey.trim();
      const res = await fetch("/api/ai-director", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "enhance",
          prompt: shot.prompt,
          cameraId: shot.cameraId,
          lookId: shot.lookId,
        }),
      });
      const data = (await res.json()) as { prompt?: string };
      if (res.ok && data.prompt) {
        updateShot(shot.id, (s) => ({ ...s, prompt: data.prompt! }));
        showToast(`Enhanced Shot 0${shot.order + 1} prompt.`);
      }
    } finally {
      setEnhancingShotId(null);
    }
  };

  const submitSingleShot = async (shot: DirectorShotState): Promise<boolean> => {
    if (!hasVideoKey) {
      setShowKeyModal(true);
      showToast("Connect a fal.ai or Replicate API key to generate real MP4 clips.", "error");
      return false;
    }

    updateShot(shot.id, (s) => ({
      ...s,
      status: "queued",
      progress: 12,
      statusMessage: "Submitting to GPU queue…",
      error: undefined,
    }));

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (selectedModel.provider === "fal" && falKey.trim()) headers["x-fal-key"] = falKey.trim();
      if (selectedModel.provider === "replicate" && repToken.trim()) {
        headers["x-replicate-token"] = repToken.trim();
      }

      const res = await fetch("/api/ai-video", {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt: shot.prompt,
          modelId: selectedModel.id,
          cameraId: shot.cameraId,
          lookId: shot.lookId,
          aspectRatio: project.aspectRatio,
          durationSec: selectedModel.durations.includes(shot.durationSec)
            ? shot.durationSec
            : selectedModel.defaultDuration,
          imageDataUrl: shot.startFrameDataUrl,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        provider?: "fal" | "replicate";
        statusUrl?: string;
        responseUrl?: string;
        replicatePredictionId?: string;
        error?: string;
        message?: string;
      };

      if (!res.ok || !data.id) {
        updateShot(shot.id, (s) => ({
          ...s,
          status: "failed",
          progress: 0,
          error: data.message || data.error || "Failed to queue shot.",
        }));
        return false;
      }

      updateShot(shot.id, (s) => ({
        ...s,
        status: "queued",
        progress: 18,
        provider: data.provider ?? selectedModel.provider,
        statusUrl: data.statusUrl,
        responseUrl: data.responseUrl,
        replicatePredictionId: data.replicatePredictionId,
        statusMessage: "Queued on GPU cluster…",
      }));
      return true;
    } catch (err) {
      updateShot(shot.id, (s) => ({
        ...s,
        status: "failed",
        progress: 0,
        error: err instanceof Error ? err.message : "Network error",
      }));
      return false;
    }
  };

  const submitBatchRender = async (shotsList?: DirectorShotState[]) => {
    if (!hasVideoKey) {
      setShowKeyModal(true);
      showToast("Connect a fal.ai or Replicate key to auto-render all shots.", "info");
      return;
    }
    const queue = (shotsList ?? project.shots).filter(
      (s) => s.status !== "completed" && s.status !== "queued" && s.status !== "generating"
    );
    if (queue.length === 0) {
      showToast("All shots are already rendered or queued.");
      return;
    }

    stopQueueRef.current = false;
    setIsAutoQueueRunning(true);
    setMobilePane("stage");
    showToast(`Auto-rendering ${queue.length} shots on ${selectedModel.label}…`);

    for (const shot of queue) {
      if (stopQueueRef.current) break;
      setActiveShotId(shot.id);
      await submitSingleShot(shot);
      await new Promise((r) => setTimeout(r, 700));
    }
    setIsAutoQueueRunning(false);
  };

  const handleMoveShot = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.shots.length) return;
    setProject((prev) => {
      const next = [...prev.shots];
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        shots: next.map((s, i) => ({ ...s, order: i })),
      };
    });
  };

  const handleAddShot = () => {
    const newShot: DirectorShotState = {
      id: `shot-${Date.now().toString(36)}`,
      order: project.shots.length,
      role: "ACTION",
      title: `New Shot ${project.shots.length + 1}`,
      prompt: `Continuation frame matching ${project.title}, crisp volumetric light, natural cinematic motion.`,
      narration: "And the story accelerates into the next frame.",
      cameraId: CAMERA_PRESETS[project.shots.length % CAMERA_PRESETS.length].id,
      lookId: project.lookId,
      durationSec: 5,
      sfx: "whoosh",
      transition: "cut",
      status: "plan",
      progress: 0,
    };
    setProject((prev) => ({ ...prev, shots: [...prev.shots, newShot] }));
    setActiveShotId(newShot.id);
  };

  const handleDeleteShot = (id: string) => {
    if (project.shots.length <= 1) return;
    setProject((prev) => {
      const next = prev.shots.filter((s) => s.id !== id).map((s, i) => ({ ...s, order: i }));
      if (activeShotId === id) setActiveShotId(next[0].id);
      return { ...prev, shots: next };
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "depthforge-film"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported production plan JSON.");
  };

  const handleShotStartFrame = async (shotId: string, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      updateShot(shotId, (s) => ({ ...s, startFrameDataUrl: dataUrl }));
      showToast("Attached start frame for Image-to-Video.");
    } catch {
      showToast("Could not load image.", "error");
    }
  };

  const stageAspect =
    project.aspectRatio === "16:9"
      ? "aspect-video w-full max-w-[740px]"
      : project.aspectRatio === "1:1"
      ? "aspect-square h-[min(52dvh,480px)] max-w-[92vw]"
      : "aspect-[9/16] h-[min(56dvh,560px)] max-w-[88vw]";

  const activeCamera = CAMERA_PRESETS.find((c) => c.id === activeShot?.cameraId);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090A0D] lg:flex-row">
      {/* Subtle toast feedback */}
      {toast && (
        <div
          className={`pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-medium shadow-xl backdrop-blur-md ${
            toast.kind === "error"
              ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
              : "border-hairline bg-surface/95 text-ink"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* LEFT RAIL — Autonomous Brief & Auto-Pilot Controls */}
      <aside
        className={`${
          mobilePane === "brief" ? "flex" : "hidden"
        } min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto bg-surface p-4 lg:flex lg:w-[320px] lg:flex-none lg:border-r lg:border-hairline`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-signal/15 text-amber-signal">
              <Bot className="h-3.5 w-3.5" />
            </div>
            <span className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-ink">
              Auto-Director
            </span>
          </div>
          <button
            id="director-keys-btn"
            type="button"
            onClick={() => setShowKeyModal(true)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium transition ${
              hasVideoKey
                ? "border-teal-signal/50 bg-teal-signal/10 text-teal-signal"
                : "border-amber-signal/50 bg-amber-signal/10 text-amber-signal"
            }`}
          >
            <KeyRound className="h-3 w-3" />
            {hasVideoKey ? "GPU Ready" : "Connect GPU"}
          </button>
        </div>

        {/* One-Sentence Idea */}
        <section className="space-y-2">
          <label htmlFor="director-idea-input" className="studio-label">
            Film Concept
          </label>
          <textarea
            id="director-idea-input"
            rows={4}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder="Describe any story, concept, ad, or short film in one sentence…"
            className="studio-input resize-none leading-relaxed"
          />
          <div className="grid grid-cols-2 gap-1">
            {FILM_IDEAS.map((sample, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIdea(sample)}
                className="truncate rounded border border-hairline bg-obsidian px-2 py-1 text-left text-[10px] text-muted transition hover:border-amber-signal/50 hover:text-ink"
              >
                {["Sunken City", "Neon Courier", "Eclipse Samurai", "Crystal Watch"][i]}
              </button>
            ))}
          </div>
        </section>

        {/* Format, Length, Pacing */}
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="studio-label mb-1">Format</span>
              <div className="flex rounded-md border border-hairline bg-obsidian p-0.5 font-mono text-[10px]">
                {(["9:16", "16:9", "1:1"] as VideoAspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => {
                      setAspectRatio(ar);
                      setProject((prev) => ({ ...prev, aspectRatio: ar }));
                    }}
                    className={`flex-1 rounded py-1 transition ${
                      aspectRatio === ar ? "bg-elevated font-semibold text-amber-signal" : "text-muted"
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="studio-label mb-1">Length</span>
              <select
                value={targetDurationSec}
                onChange={(e) => setTargetDurationSec(Number(e.target.value))}
                className="studio-input py-1.5 font-mono text-[11px]"
              >
                <option value={15}>15s (3 shots)</option>
                <option value={30}>30s (4 shots)</option>
                <option value={45}>45s (5 shots)</option>
                <option value={60}>60s (6 shots)</option>
              </select>
            </div>
          </div>

          <div>
            <span className="studio-label mb-1">Pacing</span>
            <div className="grid grid-cols-3 gap-1 rounded-md border border-hairline bg-obsidian p-0.5 text-[10px]">
              {[
                { id: "viral-fast" as const, label: "Viral Fast" },
                { id: "trailer-punch" as const, label: "Trailer" },
                { id: "cinematic-slow" as const, label: "Cinematic" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPacing(p.id)}
                  className={`rounded py-1.5 font-medium transition ${
                    pacing === p.id ? "bg-elevated text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="studio-label mb-1">Film Look</span>
            <div className="flex flex-wrap gap-1">
              {LOOK_PRESETS.map((lk) => (
                <button
                  key={lk.id}
                  type="button"
                  onClick={() => setLookId(lk.id)}
                  className={`rounded border px-2 py-1 text-[10px] font-medium transition ${
                    lookId === lk.id
                      ? "border-teal-signal/60 bg-elevated text-teal-signal"
                      : "border-hairline bg-obsidian text-muted hover:text-ink"
                  }`}
                >
                  {lk.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="director-model-select" className="studio-label mb-1">
              Video Diffusion Model
            </label>
            <select
              id="director-model-select"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="studio-input text-xs"
            >
              {AI_VIDEO_MODELS.filter((m) => m.supportsT2V).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} · {m.badge}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Primary Autonomous Actions */}
        <section className="mt-auto space-y-2 pt-2">
          <button
            id="auto-direct-btn"
            type="button"
            disabled={isPlanning || idea.trim().length < 4}
            onClick={() => void handleAutoDirect(false)}
            className="studio-btn-primary w-full py-2.5 text-xs font-semibold"
          >
            {isPlanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Directing Shot List…
              </>
            ) : (
              <>
                <Wand2 className="h-3.5 w-3.5" />
                Auto-Direct Shot Plan
              </>
            )}
          </button>

          {isAutoQueueRunning ? (
            <button
              type="button"
              onClick={() => {
                stopQueueRef.current = true;
              }}
              className="studio-btn-secondary w-full border-rose-500/50 py-2 text-rose-300"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Render Queue
            </button>
          ) : (
            <button
              id="render-all-shots-btn"
              type="button"
              onClick={() => void submitBatchRender()}
              className="studio-btn-secondary w-full border-teal-signal/40 py-2 text-teal-signal hover:border-teal-signal"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Render All Shots ({project.shots.filter((s) => s.status !== "completed").length})
            </button>
          )}
        </section>
      </aside>

      {/* CENTER STAGE — Autonomous Multi-Shot Sequence Player */}
      <main
        className={`${
          mobilePane === "stage" ? "flex" : "hidden"
        } min-h-0 min-w-0 flex-1 flex-col bg-[#090A0D] lg:flex`}
      >
        {/* Top Pipeline Status Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-hairline bg-surface/60 px-4 py-2">
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-semibold text-ink">
              {project.title}
            </h1>
            <p className="truncate text-[11px] text-muted">{project.logline}</p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <span className="rounded border border-hairline bg-obsidian px-2 py-0.5 text-ink">
              {completedCount}/{project.shots.length} rendered
            </span>
            <span className="rounded border border-hairline bg-obsidian px-2 py-0.5 text-muted">
              {totalSec}s · {project.aspectRatio}
            </span>
            <button
              type="button"
              onClick={handleExportJson}
              className="studio-btn-secondary px-2 py-1 text-[10px]"
              title="Export production plan JSON"
            >
              <FileJson className="h-3 w-3" />
              <span className="hidden sm:inline">Plan JSON</span>
            </button>
          </div>
        </div>

        {/* Cinematic Stage */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-3 sm:p-5">
          <div
            className={`relative flex flex-col overflow-hidden rounded-[22px] border border-hairline bg-[#06070A] shadow-[0_28px_90px_rgba(0,0,0,0.72)] ${stageAspect}`}
          >
            {/* Multi-Shot Segmented Story Bar */}
            <div className="absolute left-3 right-3 top-3 z-20 flex gap-1">
              {project.shots.map((shot, i) => {
                const isCurrent = shot.id === activeShot?.id;
                const isPast = i < activeShotIndex;
                return (
                  <button
                    key={shot.id}
                    type="button"
                    aria-label={`Jump to shot ${i + 1}`}
                    onClick={() => setActiveShotId(shot.id)}
                    className="h-1 flex-1 overflow-hidden rounded-full bg-white/20"
                  >
                    <div
                      className={`h-full transition-all duration-300 ${
                        isCurrent
                          ? "w-full bg-amber-signal"
                          : isPast || shot.status === "completed"
                          ? "w-full bg-teal-signal/80"
                          : "w-0"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Active Shot Content: Real <video> OR Interactive Storyboard Preview */}
            {activeShot?.videoUrl ? (
              <video
                key={activeShot.videoUrl}
                src={activeShot.videoUrl}
                controls
                autoPlay={isPlayingSequence}
                playsInline
                onEnded={() => {
                  if (isPlayingSequence) {
                    const next = project.shots[activeShotIndex + 1];
                    if (next) setActiveShotId(next.id);
                    else setIsPlayingSequence(false);
                  }
                }}
                className="h-full w-full object-cover"
              />
            ) : activeShot && (activeShot.status === "queued" || activeShot.status === "generating") ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
                <Loader2 className="h-9 w-9 animate-spin text-amber-signal" />
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-amber-signal">
                    Shot 0{activeShotIndex + 1} · {activeShot.role}
                  </div>
                  <div className="font-display text-base font-semibold text-ink">
                    {activeShot.title}
                  </div>
                  <div className="font-mono text-[11px] text-teal-signal">
                    {activeShot.statusMessage || "Rendering on AI GPU…"}
                  </div>
                </div>
                <div className="h-1.5 w-48 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#22D3EE] transition-all duration-500"
                    style={{ width: `${activeShot.progress}%` }}
                  />
                </div>
              </div>
            ) : activeShot ? (
              <div className="relative flex flex-1 flex-col justify-between p-5 pt-9">
                {/* Ambient cinematic backdrop or uploaded start frame */}
                {activeShot.startFrameDataUrl ? (
                  <div
                    className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-45"
                    style={{ backgroundImage: `url(${activeShot.startFrameDataUrl})` }}
                  />
                ) : (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(34,211,238,0.14),rgba(245,158,11,0.06)_45%,rgba(6,7,10,0.98)_80%)]" />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06070A] via-transparent to-[#06070A]/60" />

                {/* Top badges */}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] ${
                      ROLE_COLORS[activeShot.role]
                    }`}
                  >
                    0{activeShotIndex + 1} · {activeShot.role}
                  </span>
                  <span className="rounded border border-hairline bg-black/60 px-2 py-0.5 font-mono text-[10px] text-teal-signal">
                    {activeCamera?.arrow} {activeCamera?.short ?? activeShot.cameraId} ·{" "}
                    {activeShot.durationSec}s
                  </span>
                </div>

                {/* Center Storyboard Card */}
                <div className="relative z-10 my-auto space-y-3 text-center">
                  <Film className="mx-auto h-7 w-7 text-amber-signal/80" />
                  <h2 className="font-display text-xl font-bold tracking-tight text-ink">
                    {activeShot.title}
                  </h2>
                  <p className="mx-auto max-w-[90%] text-xs leading-relaxed text-ink/75">
                    {activeShot.prompt}
                  </p>
                  {activeShot.error && (
                    <div className="mx-auto flex max-w-[90%] items-center justify-center gap-1.5 rounded border border-rose-500/40 bg-rose-950/60 px-2.5 py-1 text-[10px] text-rose-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{activeShot.error}</span>
                    </div>
                  )}
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => void submitSingleShot(activeShot)}
                      className="studio-btn-primary px-4 py-2 text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {activeShot.status === "failed" ? "Retry Render" : "Render Shot on GPU"}
                    </button>
                  </div>
                </div>

                {/* Synced Voiceover Subtitle Preview */}
                <div className="relative z-10 rounded-lg border border-white/10 bg-black/65 px-3 py-2 text-center backdrop-blur-sm">
                  <p className="text-xs font-medium leading-snug text-ink">
                    “{activeShot.narration}”
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {/* Transport Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-2.5 py-1.5">
            <button
              type="button"
              aria-label="Previous shot"
              onClick={() =>
                setActiveShotId(project.shots[Math.max(0, activeShotIndex - 1)].id)
              }
              className="studio-btn-secondary px-2 py-1.5"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <button
              id="director-play-seq-btn"
              type="button"
              onClick={() => setIsPlayingSequence((p) => !p)}
              className="studio-btn-primary px-3.5 py-1.5"
            >
              {isPlayingSequence ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Play Sequence
                </>
              )}
            </button>

            <button
              type="button"
              aria-label="Next shot"
              onClick={() =>
                setActiveShotId(
                  project.shots[Math.min(project.shots.length - 1, activeShotIndex + 1)].id
                )
              }
              className="studio-btn-secondary px-2 py-1.5"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 hidden h-4 w-px bg-hairline sm:block" />

            <button
              type="button"
              onClick={() => setVoiceoverEnabled((v) => !v)}
              className={`studio-btn-secondary px-2.5 py-1.5 ${
                voiceoverEnabled ? "border-teal-signal/60 text-teal-signal" : ""
              }`}
              title="Preview spoken voiceover via browser SpeechSynthesis"
            >
              {voiceoverEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{voiceoverEnabled ? "Voice On" : "Voice"}</span>
            </button>

            {activeShot?.videoUrl && (
              <a
                href={activeShot.videoUrl}
                download={`${project.title}-${activeShot.role}.mp4`}
                target="_blank"
                rel="noreferrer"
                className="studio-btn-secondary px-2.5 py-1.5 text-amber-signal"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download</span>
              </a>
            )}
          </div>
        </div>
      </main>

      {/* RIGHT RAIL — Autonomous Shot Cards Editor */}
      <aside
        className={`${
          mobilePane === "shots" ? "flex" : "hidden"
        } min-h-0 w-full flex-1 flex-col bg-surface lg:flex lg:w-[370px] lg:flex-none lg:border-l lg:border-hairline`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-hairline px-4 py-3">
          <div>
            <div className="font-display text-xs font-semibold uppercase tracking-[0.08em] text-ink">
              Shot List ({project.shots.length})
            </div>
            <div className="truncate font-mono text-[10px] text-muted">
              {project.visualAnchor}
            </div>
          </div>
          <button
            id="add-shot-btn"
            type="button"
            onClick={handleAddShot}
            className="studio-btn-secondary shrink-0 px-2.5 py-1 text-[11px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
          {project.shots.map((shot, idx) => {
            const isSelected = shot.id === activeShot?.id;
            return (
              <div
                key={shot.id}
                onClick={() => setActiveShotId(shot.id)}
                className={`cursor-pointer rounded-xl border p-3 transition ${
                  isSelected
                    ? "border-amber-signal/70 bg-elevated"
                    : "border-hairline bg-obsidian hover:border-muted/40"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                        ROLE_COLORS[shot.role]
                      }`}
                    >
                      0{idx + 1} {shot.role}
                    </span>
                    <span className="truncate text-xs font-semibold text-ink">{shot.title}</span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {shot.status === "completed" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-signal" />
                    ) : shot.status === "queued" || shot.status === "generating" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-signal" />
                    ) : null}
                    <button
                      type="button"
                      aria-label="Move shot up"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveShot(idx, -1);
                      }}
                      className="rounded p-1 text-muted hover:bg-surface hover:text-ink"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move shot down"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveShot(idx, 1);
                      }}
                      className="rounded p-1 text-muted hover:bg-surface hover:text-ink"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete shot"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteShot(shot.id);
                      }}
                      className="rounded p-1 text-muted hover:bg-surface hover:text-rose-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Inline prompt editor */}
                <textarea
                  rows={3}
                  value={shot.prompt}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => updateShot(shot.id, (s) => ({ ...s, prompt: e.target.value }))}
                  className="mb-2 w-full resize-none rounded border border-hairline/80 bg-surface px-2.5 py-1.5 text-[11px] leading-relaxed text-ink outline-none focus:border-amber-signal/60"
                />

                {/* Narration line */}
                <input
                  value={shot.narration}
                  placeholder="Voiceover narration line…"
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => updateShot(shot.id, (s) => ({ ...s, narration: e.target.value }))}
                  className="mb-2 w-full rounded border border-hairline/70 bg-obsidian px-2 py-1 text-[11px] text-muted outline-none focus:border-teal-signal/60 focus:text-ink"
                />

                {/* Shot controls row */}
                <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <select
                    value={shot.cameraId}
                    onChange={(e) => updateShot(shot.id, (s) => ({ ...s, cameraId: e.target.value }))}
                    className="rounded border border-hairline bg-surface px-1.5 py-1 font-mono text-[10px] text-teal-signal outline-none"
                  >
                    {CAMERA_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.short}
                      </option>
                    ))}
                  </select>

                  <select
                    value={shot.durationSec}
                    onChange={(e) =>
                      updateShot(shot.id, (s) => ({ ...s, durationSec: Number(e.target.value) }))
                    }
                    className="rounded border border-hairline bg-surface px-1.5 py-1 font-mono text-[10px] text-ink outline-none"
                  >
                    <option value={5}>5s</option>
                    <option value={6}>6s</option>
                    <option value={10}>10s</option>
                  </select>

                  <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-hairline bg-surface px-1.5 py-1 text-[10px] text-muted hover:text-ink">
                    <ImagePlus className="h-3 w-3" />
                    <span>{shot.startFrameDataUrl ? "Img ✓" : "Frame"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleShotStartFrame(shot.id, e.target.files?.[0])}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={enhancingShotId === shot.id}
                    onClick={() => void handleEnhanceShot(shot)}
                    className="inline-flex items-center gap-1 rounded border border-hairline bg-surface px-1.5 py-1 text-[10px] text-amber-signal hover:border-amber-signal/60"
                    title="Enhance prompt with cinema details"
                  >
                    {enhancingShotId === shot.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    Enhance
                  </button>

                  <button
                    type="button"
                    onClick={() => void submitSingleShot(shot)}
                    className="ml-auto inline-flex items-center gap-1 rounded bg-amber-signal/15 px-2 py-1 text-[10px] font-semibold text-amber-signal hover:bg-amber-signal/25"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {shot.status === "completed" ? "Redo" : "Render"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Director mobile navigation"
        className="pb-safe shrink-0 border-t border-hairline bg-surface lg:hidden"
      >
        <div className="grid h-14 grid-cols-3">
          {[
            { id: "stage" as const, label: "Stage", icon: Film },
            { id: "brief" as const, label: "Auto-Direct", icon: Bot },
            { id: "shots" as const, label: `Shots (${project.shots.length})`, icon: Camera },
          ].map(({ id, label, icon: Icon }) => {
            const active = mobilePane === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobilePane(id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition ${
                  active ? "text-amber-signal" : "text-muted hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Unified AI Provider Keys Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Connect AI Video & Director Keys
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Stored only in your browser session and sent over HTTPS.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close keys modal"
                onClick={() => setShowKeyModal(false)}
                className="rounded p-1 text-muted hover:bg-elevated hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <div className="mb-1 flex justify-between">
                  <label className="studio-label">fal.ai Key (Kling + Hailuo Video)</label>
                  <a
                    href="https://fal.ai/dashboard/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[10px] text-teal-signal hover:underline"
                  >
                    Get key ↗
                  </a>
                </div>
                <input
                  type="password"
                  value={falKey}
                  onChange={(e) => setFalKey(e.target.value)}
                  placeholder={serverKeys.falConfigured ? "Server FAL_KEY active" : "Paste fal.ai key…"}
                  className="studio-input font-mono text-xs"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <label className="studio-label">Replicate Token (Wan Video)</label>
                  <a
                    href="https://replicate.com/account/api-tokens"
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[10px] text-teal-signal hover:underline"
                  >
                    Get token ↗
                  </a>
                </div>
                <input
                  type="password"
                  value={repToken}
                  onChange={(e) => setRepToken(e.target.value)}
                  placeholder={
                    serverKeys.replicateConfigured ? "Server REPLICATE_API_TOKEN active" : "Paste r8_... token…"
                  }
                  className="studio-input font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="studio-label mb-1">OpenAI (Optional LLM)</label>
                  <input
                    type="password"
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    placeholder={serverKeys.openaiConfigured ? "Active" : "sk-..."}
                    className="studio-input font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="studio-label mb-1">Gemini (Optional LLM)</label>
                  <input
                    type="password"
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder={serverKeys.geminiConfigured ? "Active" : "AIza..."}
                    className="studio-input font-mono text-[11px]"
                  />
                </div>
              </div>

              <p className="rounded-lg border border-hairline bg-obsidian p-2.5 text-[11px] leading-relaxed text-muted">
                Shot planning & prompt enhancement work even <strong className="text-ink">without</strong>{" "}
                an OpenAI/Gemini key. Add a <code className="text-amber-signal">FAL_KEY</code> or{" "}
                <code className="text-amber-signal">REPLICATE_API_TOKEN</code> to render real MP4 clips.
              </p>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="studio-btn-secondary"
                >
                  Cancel
                </button>
                <button type="button" onClick={handleSaveKeys} className="studio-btn-primary">
                  <Copy className="hidden" />
                  Save Keys
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
