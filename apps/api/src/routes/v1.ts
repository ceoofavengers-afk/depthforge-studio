import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import {
  GenerateDepthLayersRequestSchema,
  GenerateScriptRequestSchema,
  GenerateStoryboardRequestSchema,
  GenerateVoiceoverRequestSchema,
  MOTION_STYLES,
  PLATFORM_SAFE_AREAS,
  RenderVideoRequestSchema,
  TRANSITION_PRESETS,
  VOICE_PRESETS,
} from "@depthforge/shared";
import { config } from "../config.js";
import { generateViralScript } from "../services/script-generator.js";
import { generateStoryboardFromScript } from "../services/storyboard-generator.js";
import { generateVoiceoverAndTimestamps } from "../services/voiceover-service.js";
import { generateDepthLayerAssets } from "../services/depth-layer-service.js";
import { renderJobManager } from "../services/job-store.js";

export async function registerV1Routes(app: FastifyInstance): Promise<void> {
  // Health & capability diagnostics
  app.get("/api/v1/health", async () => {
    return {
      status: "ok",
      service: "depthforge-api",
      queueBackend: renderJobManager.backend,
      llmProvider: config.llmProvider,
      ttsProvider: config.ttsProvider,
      whisperProvider: config.whisperProvider,
      imageProvider: config.imageProvider,
      depthProvider: config.depthProvider,
      remotionRenderer: config.enableRemotionRenderer,
      timestamp: new Date().toISOString(),
    };
  });

  // Reference catalog metadata (Opus styles, transitions, safe areas, voices)
  app.get("/api/v1/catalog", async () => {
    return {
      styles: Object.values(MOTION_STYLES),
      transitions: TRANSITION_PRESETS,
      safeAreas: PLATFORM_SAFE_AREAS,
      voices: VOICE_PRESETS,
    };
  });

  // 1) POST /api/v1/scripts/generate
  app.post("/api/v1/scripts/generate", async (request, reply) => {
    const parsed = GenerateScriptRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid script request", details: parsed.error.flatten() });
    }
    const script = await generateViralScript(parsed.data);
    return reply.code(200).send(script);
  });

  // 2) POST /api/v1/storyboard/generate
  app.post("/api/v1/storyboard/generate", async (request, reply) => {
    const parsed = GenerateStoryboardRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid storyboard request", details: parsed.error.flatten() });
    }
    const storyboard = generateStoryboardFromScript(parsed.data);
    return reply.code(200).send(storyboard);
  });

  // 3) POST /api/v1/audio/voiceover
  app.post("/api/v1/audio/voiceover", async (request, reply) => {
    const parsed = GenerateVoiceoverRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid voiceover request", details: parsed.error.flatten() });
    }
    const result = await generateVoiceoverAndTimestamps(parsed.data);
    return reply.code(200).send(result);
  });

  // 4) POST /api/v1/assets/depth-layers (Flux/SDXL + Depth Anything V2 + procedural fallback)
  app.post("/api/v1/assets/depth-layers", async (request, reply) => {
    const parsed = GenerateDepthLayersRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid depth-layer request", details: parsed.error.flatten() });
    }
    const assets = await generateDepthLayerAssets(parsed.data);
    return reply.code(200).send(assets);
  });

  // 5) POST /api/v1/render/video
  app.post("/api/v1/render/video", async (request, reply) => {
    const parsed = RenderVideoRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid render payload", details: parsed.error.flatten() });
    }
    const job = await renderJobManager.enqueue(parsed.data);
    return reply.code(202).send(job);
  });

  // 6) GET /api/v1/jobs/:id
  app.get<{ Params: { id: string } }>("/api/v1/jobs/:id", async (request, reply) => {
    const job = await renderJobManager.getJob(request.params.id);
    if (!job) {
      return reply.code(404).send({ error: `Render job '${request.params.id}' not found` });
    }
    return reply.code(200).send(job);
  });

  app.get("/api/v1/jobs", async () => {
    return { jobs: await renderJobManager.listJobs() };
  });

  // Download rendered MP4
  app.get<{ Params: { id: string } }>("/api/v1/jobs/:id/download", async (request, reply) => {
    const safeId = request.params.id.replace(/[^a-zA-Z0-9_-]/g, "");
    const mp4Path = path.join(config.renderOutputDir, "jobs", safeId, `${safeId}.mp4`);
    try {
      await fsPromises.access(mp4Path);
      reply.header("Content-Type", "video/mp4");
      reply.header("Content-Disposition", `attachment; filename="depthforge-${safeId}.mp4"`);
      return reply.send(fs.createReadStream(mp4Path));
    } catch {
      return reply.code(404).send({ error: "MP4 file not available for this job yet." });
    }
  });

  // Download reproducible render manifest
  app.get<{ Params: { id: string } }>("/api/v1/jobs/:id/manifest", async (request, reply) => {
    const safeId = request.params.id.replace(/[^a-zA-Z0-9_-]/g, "");
    const manifestPath = path.join(config.renderOutputDir, "jobs", safeId, "manifest.json");
    try {
      const data = await fsPromises.readFile(manifestPath, "utf-8");
      reply.header("Content-Type", "application/json");
      return reply.send(data);
    } catch {
      return reply.code(404).send({ error: "Manifest not found for this job." });
    }
  });

  // Serve generated AI images & depth maps
  app.get<{ Params: { filename: string } }>("/api/v1/assets/:filename", async (request, reply) => {
    const safeName = path.basename(request.params.filename);
    const filePath = path.join(config.renderOutputDir, "assets", safeName);
    try {
      await fsPromises.access(filePath);
      const mime = safeName.endsWith(".svg")
        ? "image/svg+xml"
        : safeName.endsWith(".jpg") || safeName.endsWith(".jpeg")
        ? "image/jpeg"
        : "image/png";
      reply.header("Content-Type", mime);
      return reply.send(fs.createReadStream(filePath));
    } catch {
      return reply.code(404).send({ error: "Asset file not found." });
    }
  });

  // Serve synthesized voiceover audio files
  app.get<{ Params: { filename: string } }>("/api/v1/audio/:filename", async (request, reply) => {
    const safeName = path.basename(request.params.filename);
    const filePath = path.join(config.renderOutputDir, "audio", safeName);
    try {
      await fsPromises.access(filePath);
      const mime = safeName.endsWith(".mp3") ? "audio/mpeg" : "audio/wav";
      reply.header("Content-Type", mime);
      return reply.send(fs.createReadStream(filePath));
    } catch {
      return reply.code(404).send({ error: "Audio file not found." });
    }
  });
}
