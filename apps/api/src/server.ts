import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config.js";
import { registerV1Routes } from "./routes/v1.js";
import { renderJobManager } from "./services/job-store.js";

async function bootstrap() {
  const app = Fastify({ logger: true, bodyLimit: 10 * 1024 * 1024 });

  await app.register(cors, {
    origin: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  });

  await renderJobManager.init(true);
  await registerV1Routes(app);

  app.get("/", async () => ({
    name: "DepthForge Studio API",
    version: "1.0.0",
    queueBackend: renderJobManager.backend,
    endpoints: [
      "POST /api/v1/scripts/generate",
      "POST /api/v1/storyboard/generate",
      "POST /api/v1/audio/voiceover",
      "POST /api/v1/render/video",
      "GET /api/v1/jobs/:id",
      "GET /api/v1/catalog",
      "GET /api/v1/health",
    ],
  }));

  const shutdown = async () => {
    await renderJobManager.close();
    await app.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: config.port, host: config.host });
  app.log.info(`DepthForge API listening on http://${config.host}:${config.port} (queue=${renderJobManager.backend})`);
}

bootstrap().catch((err) => {
  console.error("Failed to start DepthForge API:", err);
  process.exit(1);
});
