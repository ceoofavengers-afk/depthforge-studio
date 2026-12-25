import { Worker } from "bullmq";
import { Redis } from "ioredis";
import type { RenderVideoRequest } from "@depthforge/shared";
import { config } from "./config.js";
import { executeRenderPipeline } from "./services/render-service.js";

/**
 * Standalone BullMQ worker process for scaling 1080x1920 Remotion/FFmpeg rendering horizontally.
 */
async function startWorker() {
  const redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
  const worker = new Worker(
    "depthforge-render-jobs",
    async (job) => {
      const data = job.data as { jobId: string; payload: RenderVideoRequest };
      console.log(`[worker] Starting render job ${data.jobId}`);
      await executeRenderPipeline(data.jobId, data.payload, (patch) => {
        console.log(`[worker:${data.jobId}] ${patch.progress ?? "-"}% ${patch.stageMessage ?? ""}`);
      });
    },
    { connection: redis, concurrency: Math.max(1, config.remotionConcurrency) }
  );

  worker.on("completed", (job) => console.log(`[worker] Completed ${job.id}`));
  worker.on("failed", (job, err) => console.error(`[worker] Failed ${job?.id}:`, err));
  console.log(`[worker] Connected to ${config.redisUrl} (concurrency=${config.remotionConcurrency})`);
}

startWorker().catch((err) => {
  console.error("[worker] Fatal error:", err);
  process.exit(1);
});
