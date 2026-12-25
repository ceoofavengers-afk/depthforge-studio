import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import type { RenderJob, RenderVideoRequest } from "@depthforge/shared";
import { config } from "../config.js";
import { createRenderJobId, executeRenderPipeline } from "./render-service.js";

const QUEUE_NAME = "depthforge-render-jobs";

export class RenderJobManager {
  private readonly memoryJobs = new Map<string, RenderJob>();
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private redis: Redis | null = null;
  public backend: "bullmq-redis" | "in-process" = "in-process";

  async init(startEmbeddedWorker = true): Promise<void> {
    if (config.useRedisQueue === "false") {
      this.backend = "in-process";
      return;
    }

    try {
      const redis = new Redis(config.redisUrl, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
        retryStrategy: () => null, // fail fast in auto mode if Redis isn't running locally
      });
      await redis.connect();
      await redis.ping();

      this.redis = redis;
      this.queue = new Queue(QUEUE_NAME, { connection: redis });
      this.backend = "bullmq-redis";

      if (startEmbeddedWorker) {
        this.worker = new Worker(
          QUEUE_NAME,
          async (bullJob: Job<{ jobId: string; payload: RenderVideoRequest }>) => {
            await this.runJob(bullJob.data.jobId, bullJob.data.payload);
          },
          { connection: redis, concurrency: Math.max(1, config.remotionConcurrency) }
        );
      }
    } catch {
      this.backend = "in-process";
      this.redis = null;
      this.queue = null;
    }
  }

  private async runJob(jobId: string, payload: RenderVideoRequest): Promise<void> {
    try {
      await executeRenderPipeline(jobId, payload, (patch) => {
        const current = this.memoryJobs.get(jobId);
        if (!current) return;
        const updated: RenderJob = {
          ...current,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        this.memoryJobs.set(jobId, updated);
        if (this.redis) {
          void this.redis.set(`depthforge:job:${jobId}`, JSON.stringify(updated), "EX", 86400);
        }
      });
    } catch (err) {
      const current = this.memoryJobs.get(jobId);
      const failed: RenderJob = {
        ...(current ?? {
          id: jobId,
          fps: payload.storyboard.fps,
          width: 1080,
          height: 1920,
          durationSec: payload.storyboard.totalDurationSec,
          queueBackend: this.backend,
          createdAt: new Date().toISOString(),
        }),
        status: "failed",
        progress: 100,
        stageMessage: "Render pipeline encountered an error.",
        error: err instanceof Error ? err.message : String(err),
        updatedAt: new Date().toISOString(),
      };
      this.memoryJobs.set(jobId, failed);
      if (this.redis) {
        void this.redis.set(`depthforge:job:${jobId}`, JSON.stringify(failed), "EX", 86400);
      }
    }
  }

  async enqueue(payload: RenderVideoRequest): Promise<RenderJob> {
    const id = createRenderJobId();
    const now = new Date().toISOString();
    const totalSec = payload.storyboard.scenes.reduce((s, sc) => s + sc.durationSec, 0);

    const job: RenderJob = {
      id,
      status: "queued",
      progress: 4,
      stageMessage:
        this.backend === "bullmq-redis"
          ? "Queued in BullMQ / Redis render cluster…"
          : "Queued in local in-process render worker…",
      fps: payload.storyboard.fps,
      width: 1080,
      height: 1920,
      durationSec: Number(totalSec.toFixed(2)),
      queueBackend: this.backend,
      createdAt: now,
      updatedAt: now,
    };

    this.memoryJobs.set(id, job);
    if (this.redis) {
      await this.redis.set(`depthforge:job:${id}`, JSON.stringify(job), "EX", 86400);
    }

    if (this.queue && this.backend === "bullmq-redis") {
      await this.queue.add("render-25d", { jobId: id, payload }, { jobId: id });
    } else {
      // Non-blocking async execution for local zero-Redis dev workflow
      setImmediate(() => {
        void this.runJob(id, payload);
      });
    }

    return job;
  }

  async getJob(id: string): Promise<RenderJob | null> {
    const mem = this.memoryJobs.get(id);
    if (mem) return mem;
    if (this.redis) {
      const raw = await this.redis.get(`depthforge:job:${id}`);
      if (raw) {
        return JSON.parse(raw) as RenderJob;
      }
    }
    return null;
  }

  async listJobs(): Promise<RenderJob[]> {
    return Array.from(this.memoryJobs.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  async close(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
    if (this.redis) {
      await this.redis.quit();
    }
  }
}

export const renderJobManager = new RenderJobManager();
