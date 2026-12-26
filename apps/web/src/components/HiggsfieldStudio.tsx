"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Download,
  Film,
  ImagePlus,
  KeyRound,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
  AlertCircle,
} from "lucide-react";
import {
  AI_VIDEO_MODELS,
  CAMERA_PRESETS,
  LOOK_PRESETS,
  STARTER_PROMPTS,
  type GeneratedVideoClip,
  type VideoAspectRatio,
} from "@/lib/ai-video-models";

const HISTORY_STORAGE_KEY = "depthforge:ai-clips:v1";

function compressImageToDataUrl(file: File, maxDim = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const HiggsfieldStudio: React.FC = () => {
  const [prompt, setPrompt] = useState(STARTER_PROMPTS[0]);
  const [modelId, setModelId] = useState(AI_VIDEO_MODELS[0].id);
  const [cameraId, setCameraId] = useState(CAMERA_PRESETS[0].id);
  const [lookId, setLookId] = useState(LOOK_PRESETS[0].id);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [durationSec, setDurationSec] = useState(5);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);

  const [serverKeys, setServerKeys] = useState({ falConfigured: false, replicateConfigured: false });
  const [falKey, setFalKey] = useState("");
  const [replicateToken, setReplicateToken] = useState("");
  const [showKeyModal, setShowKeyModal] = useState(false);

  const [clips, setClips] = useState<GeneratedVideoClip[]>([]);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mobileView, setMobileView] = useState<"create" | "player">("create");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedModel = AI_VIDEO_MODELS.find((m) => m.id === modelId) ?? AI_VIDEO_MODELS[0];
  const activeClip = clips.find((c) => c.id === activeClipId) ?? clips[0] ?? null;

  const hasKeyForModel =
    selectedModel.provider === "fal"
      ? serverKeys.falConfigured || Boolean(falKey.trim())
      : serverKeys.replicateConfigured || Boolean(replicateToken.trim());

  // Load server key status + saved keys + clip history
  useEffect(() => {
    void fetch("/api/ai-video")
      .then((r) => r.json())
      .then((data: { falConfigured?: boolean; replicateConfigured?: boolean }) => {
        setServerKeys({
          falConfigured: Boolean(data.falConfigured),
          replicateConfigured: Boolean(data.replicateConfigured),
        });
      })
      .catch(() => {});

    try {
      setFalKey(window.sessionStorage.getItem("df:fal_key") ?? "");
      setReplicateToken(window.sessionStorage.getItem("df:rep_token") ?? "");
      const saved = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GeneratedVideoClip[];
        if (Array.isArray(parsed)) {
          setClips(parsed);
          if (parsed[0]) setActiveClipId(parsed[0].id);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Persist completed clip history
  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(clips.slice(0, 24)));
    } catch {
      // ignore quota errors
    }
  }, [clips]);

  // Keep model duration / aspect ratio valid when switching models
  useEffect(() => {
    if (!selectedModel.durations.includes(durationSec)) {
      setDurationSec(selectedModel.defaultDuration);
    }
    if (!selectedModel.aspectRatios.includes(aspectRatio)) {
      setAspectRatio(selectedModel.aspectRatios[0]);
    }
  }, [selectedModel, durationSec, aspectRatio]);

  // Elapsed timer while active clip is generating
  useEffect(() => {
    if (!activeClip || (activeClip.status !== "queued" && activeClip.status !== "generating")) {
      return;
    }
    const started = new Date(activeClip.createdAt).getTime();
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - started) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeClip]);

  // Poll pending video generation jobs
  useEffect(() => {
    const pending = clips.filter((c) => c.status === "queued" || c.status === "generating");
    if (pending.length === 0) return;

    const timer = window.setInterval(() => {
      for (const clip of pending) {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (clip.provider === "fal" && falKey.trim()) headers["x-fal-key"] = falKey.trim();
        if (clip.provider === "replicate" && replicateToken.trim()) {
          headers["x-replicate-token"] = replicateToken.trim();
        }

        void fetch("/api/ai-video/status", {
          method: "POST",
          headers,
          body: JSON.stringify({
            provider: clip.provider,
            statusUrl: clip.statusUrl,
            responseUrl: clip.responseUrl,
            replicatePredictionId: clip.replicatePredictionId,
          }),
        })
          .then((r) => r.json())
          .then(
            (data: {
              status?: GeneratedVideoClip["status"];
              progress?: number;
              statusMessage?: string;
              videoUrl?: string;
              error?: string;
            }) => {
              if (!data.status) return;
              setClips((prev) =>
                prev.map((item) =>
                  item.id === clip.id
                    ? {
                        ...item,
                        status: data.status!,
                        progress: data.progress ?? item.progress,
                        statusMessage: data.statusMessage ?? item.statusMessage,
                        videoUrl: data.videoUrl ?? item.videoUrl,
                        error: data.error ?? item.error,
                      }
                    : item
                )
              );
            }
          )
          .catch(() => {
            // keep polling on transient network blip
          });
      }
    }, 3200);

    return () => window.clearInterval(timer);
  }, [clips, falKey, replicateToken]);

  const handleSaveKeys = () => {
    try {
      window.sessionStorage.setItem("df:fal_key", falKey.trim());
      window.sessionStorage.setItem("df:rep_token", replicateToken.trim());
    } catch {
      // ignore
    }
    setShowKeyModal(false);
    setErrorMsg(null);
  };

  const handleImagePick = async (file?: File) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageDataUrl(compressed);
      setImageName(file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not process image.");
    }
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    if (!hasKeyForModel) {
      setShowKeyModal(true);
      return;
    }
    if (selectedModel.supportsT2V === false && !imageDataUrl) {
      setErrorMsg(`${selectedModel.label} needs a start frame image. Upload an image or pick Kling 2.5 Turbo Pro.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (selectedModel.provider === "fal" && falKey.trim()) headers["x-fal-key"] = falKey.trim();
      if (selectedModel.provider === "replicate" && replicateToken.trim()) {
        headers["x-replicate-token"] = replicateToken.trim();
      }

      const res = await fetch("/api/ai-video", {
        method: "POST",
        headers,
        body: JSON.stringify({
          prompt,
          modelId: selectedModel.id,
          cameraId,
          lookId,
          aspectRatio,
          durationSec,
          imageDataUrl: imageDataUrl ?? undefined,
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
        if (data.error === "NO_FAL_KEY" || data.error === "NO_REPLICATE_TOKEN") {
          setShowKeyModal(true);
        }
        setErrorMsg(data.message || data.error || "Failed to start video generation.");
        return;
      }

      const camPreset = CAMERA_PRESETS.find((c) => c.id === cameraId);
      const lookPreset = LOOK_PRESETS.find((l) => l.id === lookId);
      const newClip: GeneratedVideoClip = {
        id: data.id,
        provider: data.provider ?? selectedModel.provider,
        modelId: selectedModel.id,
        modelLabel: selectedModel.label,
        prompt: prompt.trim(),
        cameraLabel: camPreset?.label ?? "Auto",
        lookLabel: lookPreset?.label ?? "Cinema",
        aspectRatio,
        durationSec,
        status: "queued",
        progress: 12,
        statusMessage: "Sent to AI GPU queue…",
        statusUrl: data.statusUrl,
        responseUrl: data.responseUrl,
        replicatePredictionId: data.replicatePredictionId,
        createdAt: new Date().toISOString(),
      };

      setClips((prev) => [newClip, ...prev]);
      setActiveClipId(newClip.id);
      setMobileView("player");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error starting generation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyUrl = async (clip: GeneratedVideoClip) => {
    if (!clip.videoUrl) return;
    await navigator.clipboard.writeText(clip.videoUrl).catch(() => {});
    setCopiedId(clip.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDeleteClip = (id: string) => {
    setClips((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (activeClipId === id) {
        setActiveClipId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const stageAspectClass =
    (activeClip?.aspectRatio ?? aspectRatio) === "16:9"
      ? "aspect-video w-full max-w-[760px]"
      : (activeClip?.aspectRatio ?? aspectRatio) === "1:1"
      ? "aspect-square h-[min(56dvh,520px)] max-w-[92vw]"
      : "aspect-[9/16] h-[min(60dvh,600px)] max-w-[90vw]";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-obsidian lg:flex-row">
      {/* Mobile toggle pills */}
      <div className="flex shrink-0 gap-1 border-b border-hairline bg-surface p-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileView("create")}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
            mobileView === "create"
              ? "bg-elevated text-amber-signal"
              : "text-muted hover:text-ink"
          }`}
        >
          Create
        </button>
        <button
          type="button"
          onClick={() => setMobileView("player")}
          className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
            mobileView === "player"
              ? "bg-elevated text-amber-signal"
              : "text-muted hover:text-ink"
          }`}
        >
          Video Stage {clips.length > 0 ? `(${clips.length})` : ""}
        </button>
      </div>

      {/* Left Control Rail: Prompt + Camera Controls + Start Frame + Model */}
      <aside
        className={`${
          mobileView === "create" ? "flex" : "hidden"
        } min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto border-hairline bg-surface p-4 lg:flex lg:w-[390px] lg:flex-none lg:border-r`}
      >
        {/* Key Status Bar */}
        <div className="flex items-center justify-between rounded-lg border border-hairline bg-obsidian px-3 py-2">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                hasKeyForModel ? "bg-teal-signal" : "bg-amber-signal"
              }`}
            />
            <span className="text-ink">
              {hasKeyForModel
                ? `${selectedModel.provider === "fal" ? "fal.ai" : "Replicate"} GPU Ready`
                : `Connect ${selectedModel.provider === "fal" ? "fal.ai" : "Replicate"} key`}
            </span>
          </div>
          <button
            id="open-api-keys-btn"
            type="button"
            onClick={() => setShowKeyModal(true)}
            className="inline-flex items-center gap-1 rounded border border-hairline bg-elevated px-2 py-1 text-[11px] font-medium text-ink transition hover:border-amber-signal/60"
          >
            <KeyRound className="h-3 w-3 text-amber-signal" />
            {hasKeyForModel ? "Keys" : "Add Key"}
          </button>
        </div>

        {/* Prompt Composer */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="ai-video-prompt" className="studio-label">
              Prompt
            </label>
            <span className="font-mono text-[10px] text-muted">{prompt.length} chars</span>
          </div>
          <textarea
            id="ai-video-prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the scene, subject, action, lighting, and atmosphere…"
            className="studio-input resize-none leading-relaxed"
          />
          <div className="flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((sp, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setPrompt(sp)}
                className="rounded border border-hairline bg-obsidian px-2 py-1 text-[10px] text-muted transition hover:border-amber-signal/50 hover:text-ink"
              >
                Idea {i + 1}
              </button>
            ))}
          </div>
        </section>

        {/* Start Frame Upload (Image-to-Video) */}
        <section className="space-y-1.5">
          <span className="studio-label">Start Frame (Optional · Image-to-Video)</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleImagePick(e.target.files?.[0])}
          />
          {imageDataUrl ? (
            <div className="flex items-center gap-3 rounded-lg border border-hairline bg-obsidian p-2">
              <img
                src={imageDataUrl}
                alt="Start frame"
                className="h-14 w-14 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium text-ink">{imageName ?? "Start frame"}</div>
                <div className="text-[10px] text-teal-signal">Will animate from this frame</div>
              </div>
              <button
                type="button"
                aria-label="Remove start frame"
                onClick={() => {
                  setImageDataUrl(null);
                  setImageName(null);
                }}
                className="rounded p-1 text-muted hover:bg-elevated hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              id="upload-start-frame-btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-hairline bg-obsidian px-3 py-3 text-xs text-muted transition hover:border-amber-signal/60 hover:text-ink"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Upload photo to animate</span>
            </button>
          )}
        </section>

        {/* Higgsfield-style Camera Control Presets */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="studio-label flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5 text-teal-signal" />
              Camera Motion
            </span>
            <span className="font-mono text-[10px] text-amber-signal">
              {CAMERA_PRESETS.find((c) => c.id === cameraId)?.label}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-3">
            {CAMERA_PRESETS.map((cam) => {
              const active = cam.id === cameraId;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => setCameraId(cam.id)}
                  className={`flex flex-col items-start gap-1 rounded-md border px-2 py-2 text-left transition ${
                    active
                      ? "border-amber-signal bg-elevated text-ink"
                      : "border-hairline bg-obsidian text-muted hover:border-muted/50 hover:text-ink"
                  }`}
                >
                  <span
                    className={`font-mono text-sm leading-none ${
                      active ? "text-amber-signal" : "text-teal-signal"
                    }`}
                  >
                    {cam.arrow}
                  </span>
                  <span className="text-[10px] font-medium leading-tight">{cam.short}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Visual Look */}
        <section className="space-y-1.5">
          <span className="studio-label">Film Look</span>
          <div className="flex flex-wrap gap-1.5">
            {LOOK_PRESETS.map((lk) => {
              const active = lk.id === lookId;
              return (
                <button
                  key={lk.id}
                  type="button"
                  onClick={() => setLookId(lk.id)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "border-teal-signal/70 bg-elevated text-teal-signal"
                      : "border-hairline bg-obsidian text-muted hover:text-ink"
                  }`}
                >
                  {lk.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Model + Aspect Ratio + Duration */}
        <section className="space-y-3">
          <div>
            <label htmlFor="ai-model-select" className="studio-label mb-1">
              AI Video Model
            </label>
            <select
              id="ai-model-select"
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              className="studio-input text-xs"
            >
              {AI_VIDEO_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} · {m.badge} ({m.provider})
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-muted">{selectedModel.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="studio-label mb-1">Aspect</span>
              <div className="flex gap-1 rounded-md border border-hairline bg-obsidian p-0.5 font-mono text-[11px]">
                {selectedModel.aspectRatios.map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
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
              <span className="studio-label mb-1">Duration</span>
              <div className="flex gap-1 rounded-md border border-hairline bg-obsidian p-0.5 font-mono text-[11px]">
                {selectedModel.durations.map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setDurationSec(dur)}
                    className={`flex-1 rounded py-1 transition ${
                      durationSec === dur ? "bg-elevated font-semibold text-teal-signal" : "text-muted"
                    }`}
                  >
                    {dur}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/30 p-2.5 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          id="generate-ai-video-btn"
          type="button"
          onClick={() => void handleGenerate()}
          disabled={isSubmitting || prompt.trim().length < 3}
          className="studio-btn-primary mt-auto w-full py-3 text-sm font-semibold"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Submitting to GPU…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {imageDataUrl ? "Animate Image to Video" : "Generate AI Video"}
            </>
          )}
        </button>
      </aside>

      {/* Center Video Stage + Session Gallery */}
      <main
        className={`${
          mobileView === "player" ? "flex" : "hidden"
        } min-h-0 min-w-0 flex-1 flex-col bg-obsidian lg:flex`}
      >
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-4 lg:p-6">
          <div
            className={`relative flex items-center justify-center overflow-hidden rounded-[20px] border border-hairline bg-[#06070a] shadow-[0_24px_80px_rgba(0,0,0,0.65)] ${stageAspectClass}`}
          >
            {activeClip?.videoUrl ? (
              <video
                key={activeClip.videoUrl}
                src={activeClip.videoUrl}
                controls
                autoPlay
                loop
                playsInline
                className="h-full w-full object-cover"
              />
            ) : activeClip && (activeClip.status === "queued" || activeClip.status === "generating") ? (
              <div className="flex flex-col items-center gap-4 px-6 text-center">
                <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-hairline bg-surface">
                  <Loader2 className="h-7 w-7 animate-spin text-amber-signal" />
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm font-semibold text-ink">
                    {activeClip.modelLabel} · {activeClip.cameraLabel}
                  </div>
                  <div className="font-mono text-[11px] text-teal-signal">
                    {activeClip.statusMessage}
                  </div>
                  <div className="font-mono text-[10px] text-muted">{elapsedSec}s elapsed</div>
                </div>
                <div className="h-1.5 w-48 overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#22D3EE] transition-all duration-500"
                    style={{ width: `${activeClip.progress}%` }}
                  />
                </div>
              </div>
            ) : activeClip?.status === "failed" ? (
              <div className="flex max-w-xs flex-col items-center gap-2 px-6 text-center">
                <AlertCircle className="h-8 w-8 text-rose-400" />
                <div className="text-sm font-medium text-ink">Generation failed</div>
                <p className="text-xs text-rose-200/80">{activeClip.error || "Unknown error."}</p>
              </div>
            ) : (
              <div className="flex max-w-xs flex-col items-center gap-3 px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-surface text-amber-signal">
                  <Film className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-base font-semibold text-ink">
                    Real AI Video Generation
                  </h2>
                  <p className="text-xs leading-relaxed text-muted">
                    Pick a camera move, add an optional start frame, and hit{" "}
                    <span className="text-ink">Generate AI Video</span> to render a real Kling,
                    Hailuo, or Wan MP4 clip directly in the cloud.
                  </p>
                </div>
                {!hasKeyForModel && (
                  <button
                    type="button"
                    onClick={() => setShowKeyModal(true)}
                    className="studio-btn-secondary border-amber-signal/50 text-amber-signal"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Connect fal.ai or Replicate Key
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Active Clip Actions */}
          {activeClip?.videoUrl && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <a
                href={activeClip.videoUrl}
                download={`depthforge-${activeClip.id}.mp4`}
                target="_blank"
                rel="noreferrer"
                className="studio-btn-primary"
              >
                <Download className="h-3.5 w-3.5" />
                Download MP4
              </a>
              <button
                type="button"
                onClick={() => void handleCopyUrl(activeClip)}
                className="studio-btn-secondary"
              >
                {copiedId === activeClip.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-teal-signal" />
                    Copied URL
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy URL
                  </>
                )}
              </button>
              <span className="rounded-md border border-hairline bg-surface px-2.5 py-1 font-mono text-[10px] text-muted">
                {activeClip.modelLabel} · {activeClip.cameraLabel} · {activeClip.durationSec}s
              </span>
            </div>
          )}
        </div>

        {/* Session Clips Reel */}
        {clips.length > 0 && (
          <div className="shrink-0 border-t border-hairline bg-surface px-4 py-3">
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
              <span>Generated Clips ({clips.length})</span>
              <span>Saved in browser</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {clips.map((clip) => {
                const selected = clip.id === activeClip?.id;
                return (
                  <div
                    key={clip.id}
                    className={`group relative w-40 shrink-0 rounded-lg border p-2 transition ${
                      selected ? "border-amber-signal bg-elevated" : "border-hairline bg-obsidian"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveClipId(clip.id)}
                      className="w-full text-left"
                    >
                      <div className="mb-1 flex items-center justify-between font-mono text-[9px]">
                        <span
                          className={
                            clip.status === "completed"
                              ? "text-teal-signal"
                              : clip.status === "failed"
                              ? "text-rose-400"
                              : "text-amber-signal"
                          }
                        >
                          {clip.status.toUpperCase()}
                        </span>
                        <span className="text-muted">{clip.aspectRatio}</span>
                      </div>
                      <div className="truncate text-[11px] font-medium text-ink">
                        {clip.prompt}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[9px] text-muted">
                        {clip.cameraLabel} · {clip.durationSec}s
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete clip"
                      onClick={() => handleDeleteClip(clip.id)}
                      className="absolute right-1 top-1 hidden rounded bg-black/70 p-1 text-muted hover:text-rose-400 group-hover:block"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* API Keys Modal (BYOK or Vercel env) */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Connect AI Video GPU Provider
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Keys stay in your browser session and are sent directly over HTTPS.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close keys dialog"
                onClick={() => setShowKeyModal(false)}
                className="rounded p-1 text-muted hover:bg-elevated hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="fal-key-input" className="studio-label">
                    fal.ai API Key (Kling + Hailuo)
                  </label>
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
                  id="fal-key-input"
                  type="password"
                  value={falKey}
                  onChange={(e) => setFalKey(e.target.value)}
                  placeholder={serverKeys.falConfigured ? "Server FAL_KEY already configured" : "Paste fal.ai key…"}
                  className="studio-input font-mono text-xs"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="replicate-token-input" className="studio-label">
                    Replicate Token (Wan 2.5 / 2.1)
                  </label>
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
                  id="replicate-token-input"
                  type="password"
                  value={replicateToken}
                  onChange={(e) => setReplicateToken(e.target.value)}
                  placeholder={
                    serverKeys.replicateConfigured
                      ? "Server REPLICATE_API_TOKEN already configured"
                      : "Paste r8_... token…"
                  }
                  className="studio-input font-mono text-xs"
                />
              </div>

              <div className="rounded-lg border border-hairline bg-obsidian p-2.5 text-[11px] leading-relaxed text-muted">
                <strong className="text-ink">Tip for public site owners:</strong> Add{" "}
                <code className="text-amber-signal">FAL_KEY</code> or{" "}
                <code className="text-amber-signal">REPLICATE_API_TOKEN</code> in Vercel{" "}
                <span className="text-ink">Settings → Environment Variables</span> so every visitor
                can generate real videos without pasting their own key.
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="studio-btn-secondary"
                >
                  Cancel
                </button>
                <button type="button" onClick={handleSaveKeys} className="studio-btn-primary">
                  <Upload className="h-3.5 w-3.5 rotate-180" />
                  Save for Session
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
