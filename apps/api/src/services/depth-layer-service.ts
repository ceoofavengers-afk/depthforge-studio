import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  MOTION_STYLES,
  type GenerateDepthLayersRequest,
  type GenerateDepthLayersResponse,
} from "@depthforge/shared";
import { config } from "../config.js";

function deterministicRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Provider adapter for Flux Schnell/Dev (via fal.ai HTTP API) or SDXL (via Replicate HTTP API).
 */
async function tryGenerateRemoteImage(
  req: GenerateDepthLayersRequest,
  assetsDir: string,
  assetId: string
): Promise<{ filePath: string; filename: string; providerUsed: string; remoteUrl?: string } | null> {
  const providerPref = req.imageProvider === "auto" ? config.imageProvider : req.imageProvider;

  // 1) Flux via fal.ai
  if ((providerPref === "flux" || providerPref === "auto") && config.falApiKey) {
    try {
      const endpoint = `https://fal.run/${config.fluxModel}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Key ${config.falApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: `${req.prompt}, vertical 9:16 composition, dramatic volumetric rim lighting, sculptural cutaway, clean dark backdrop, Zack D. Films 2.5D style`,
          image_size: { width: req.width, height: req.height },
          seed: req.seed,
          num_inference_steps: 4,
          enable_safety_checker: true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { images?: Array<{ url?: string }> };
        const imgUrl = data.images?.[0]?.url;
        if (imgUrl) {
          const imgRes = await fetch(imgUrl);
          if (imgRes.ok) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            const filename = `${assetId}-image.png`;
            const filePath = path.join(assetsDir, filename);
            await fs.writeFile(filePath, buf);
            return {
              filePath,
              filename,
              providerUsed: `flux:${config.fluxModel}`,
              remoteUrl: imgUrl,
            };
          }
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  // 2) SDXL via HuggingFace Inference API
  if ((providerPref === "sdxl" || providerPref === "auto") && config.huggingFaceToken) {
    try {
      const res = await fetch(
        "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-base-1.0",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${config.huggingFaceToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            inputs: `${req.prompt}, 9:16 vertical frame, cinematic studio lighting, clean depth separation`,
            parameters: { width: 768, height: 1344, num_inference_steps: 24 },
          }),
        }
      );
      if (res.ok && (res.headers.get("content-type") ?? "").startsWith("image/")) {
        const buf = Buffer.from(await res.arrayBuffer());
        const filename = `${assetId}-image.png`;
        const filePath = path.join(assetsDir, filename);
        await fs.writeFile(filePath, buf);
        return { filePath, filename, providerUsed: "sdxl:huggingface" };
      }
    } catch {
      // Fall through cleanly
    }
  }

  // 3) SDXL via Replicate API (create prediction + quick poll)
  if ((providerPref === "sdxl" || providerPref === "auto") && config.replicateApiToken) {
    try {
      const createRes = await fetch("https://api.replicate.com/v1/predictions", {
        method: "POST",
        headers: {
          Authorization: `Token ${config.replicateApiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: config.sdxlModel,
          input: {
            prompt: `${req.prompt}, vertical 9:16, volumetric rim lighting, 2.5D layered depth cutaway`,
            width: 768,
            height: 1344,
            seed: req.seed,
          },
        }),
      });
      if (createRes.ok) {
        let prediction = (await createRes.json()) as {
          status?: string;
          output?: string[] | string;
          urls?: { get?: string };
        };
        for (let attempt = 0; attempt < 20 && prediction.urls?.get; attempt++) {
          if (prediction.status === "succeeded" || prediction.status === "failed") break;
          await new Promise((r) => setTimeout(r, 1000));
          const pollRes = await fetch(prediction.urls.get, {
            headers: { Authorization: `Token ${config.replicateApiToken}` },
          });
          if (!pollRes.ok) break;
          prediction = (await pollRes.json()) as typeof prediction;
        }
        const outUrl = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
        if (prediction.status === "succeeded" && outUrl) {
          const imgRes = await fetch(outUrl);
          if (imgRes.ok) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            const filename = `${assetId}-image.png`;
            const filePath = path.join(assetsDir, filename);
            await fs.writeFile(filePath, buf);
            return {
              filePath,
              filename,
              providerUsed: `sdxl:replicate:${config.sdxlModel}`,
              remoteUrl: outUrl,
            };
          }
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

/**
 * Provider adapter for Depth Anything V2 (via HuggingFace Inference API or fal.ai).
 */
async function tryGenerateRemoteDepthMap(
  imagePath: string,
  imageRemoteUrl: string | undefined,
  req: GenerateDepthLayersRequest,
  assetsDir: string,
  assetId: string
): Promise<{ filename: string; providerUsed: string } | null> {
  const depthPref = req.depthProvider === "auto" ? config.depthProvider : req.depthProvider;
  if (depthPref === "procedural-depth") return null;

  // 1) Depth Anything V2 via HuggingFace Inference API
  if (config.huggingFaceToken && !imagePath.endsWith(".svg")) {
    try {
      const imageBytes = await fs.readFile(imagePath);
      const res = await fetch(`https://api-inference.huggingface.co/models/${config.depthModel}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.huggingFaceToken}`,
          "Content-Type": "application/octet-stream",
        },
        body: imageBytes,
      });
      if (res.ok && (res.headers.get("content-type") ?? "").startsWith("image/")) {
        const buf = Buffer.from(await res.arrayBuffer());
        const filename = `${assetId}-depth.png`;
        await fs.writeFile(path.join(assetsDir, filename), buf);
        return { filename, providerUsed: `depth-anything-v2:${config.depthModel}` };
      }
    } catch {
      // Fall through cleanly
    }
  }

  // 2) Depth Anything V2 via fal.ai (when remote image URL exists)
  if (config.falApiKey && imageRemoteUrl) {
    try {
      const res = await fetch("https://fal.run/fal-ai/image-preprocessors/depth-anything/v2", {
        method: "POST",
        headers: {
          Authorization: `Key ${config.falApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ image_url: imageRemoteUrl }),
      });
      if (res.ok) {
        const data = (await res.json()) as { image?: { url?: string } };
        const depthUrl = data.image?.url;
        if (depthUrl) {
          const dRes = await fetch(depthUrl);
          if (dRes.ok) {
            const buf = Buffer.from(await dRes.arrayBuffer());
            const filename = `${assetId}-depth.png`;
            await fs.writeFile(path.join(assetsDir, filename), buf);
            return { filename, providerUsed: "depth-anything-v2:fal-ai" };
          }
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

/**
 * Generates crisp, deterministic 1080x1920 procedural layered SVG artwork
 * styled after the Opus visual palette when external GPU APIs aren't configured.
 */
function buildProceduralLayerSvg(req: GenerateDepthLayersRequest): string {
  const style = MOTION_STYLES[req.style];
  const rand = deterministicRand(req.seed);
  const w = req.width;
  const h = req.height;
  const cx = Math.round(w * (0.46 + rand() * 0.08));
  const cy = Math.round(h * 0.43);

  const rings = Array.from({ length: 5 }, (_, i) => {
    const r = 170 + i * 95 + Math.round(rand() * 28);
    const dash = i % 2 === 0 ? `stroke-dasharray="${14 + i * 6} ${12 + i * 4}"` : "";
    const color = i % 2 === 0 ? style.accentSecondary : style.accentPrimary;
    const opacity = Math.max(0.14, 0.56 - i * 0.09).toFixed(2);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${i === 1 ? 3.5 : 2}" stroke-opacity="${opacity}" ${dash}/>`;
  }).join("\n  ");

  const shards = Array.from({ length: 8 }, (_, i) => {
    const angle = (i / 8) * Math.PI * 2 + rand() * 0.35;
    const dist = 240 + rand() * 170;
    const px = Math.round(cx + Math.cos(angle) * dist);
    const py = Math.round(cy + Math.sin(angle) * dist * 1.15);
    const size = Math.round(30 + rand() * 52);
    const color = i % 2 === 0 ? style.accentPrimary : style.accentSecondary;
    return `<rect x="${px - size / 2}" y="${py - size / 2}" width="${size}" height="${size}" rx="8" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-opacity="0.45" transform="rotate(${Math.round(rand() * 60)} ${px} ${py})"/>`;
  }).join("\n  ");

  const particles = Array.from({ length: 34 }, () => {
    const px = Math.round(rand() * w);
    const py = Math.round(rand() * h);
    const r = (1.5 + rand() * 4.2).toFixed(1);
    const op = (0.18 + rand() * 0.5).toFixed(2);
    const color = rand() > 0.45 ? style.accentPrimary : style.accentSecondary;
    return `<circle cx="${px}" cy="${py}" r="${r}" fill="${color}" fill-opacity="${op}"/>`;
  }).join("\n  ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="42%" r="72%">
      <stop offset="0%" stop-color="${style.bgSecondary}"/>
      <stop offset="68%" stop-color="${style.bgBase}"/>
      <stop offset="100%" stop-color="#050609"/>
    </radialGradient>
    <radialGradient id="heroOrb" cx="34%" cy="30%" r="68%">
      <stop offset="0%" stop-color="#FFFBEB"/>
      <stop offset="28%" stop-color="${style.accentPrimary}"/>
      <stop offset="78%" stop-color="${style.bgSecondary}"/>
      <stop offset="100%" stop-color="#080A0F"/>
    </radialGradient>
    <linearGradient id="godRay" x1="15%" y1="0%" x2="82%" y2="100%">
      <stop offset="0%" stop-color="${style.accentPrimary}" stop-opacity="0.28"/>
      <stop offset="48%" stop-color="${style.accentSecondary}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <filter id="softBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bgGlow)"/>
  <polygon points="${Math.round(w * 0.08)},0 ${Math.round(w * 0.56)},0 ${Math.round(w * 0.96)},${h} ${Math.round(w * 0.34)},${h}" fill="url(#godRay)"/>
  <ellipse cx="${cx}" cy="${cy}" rx="340" ry="340" fill="${style.accentPrimary}" fill-opacity="0.16" filter="url(#softBlur)"/>
  ${rings}
  ${shards}
  <circle cx="${cx}" cy="${cy}" r="185" fill="url(#heroOrb)" stroke="${style.accentSecondary}" stroke-opacity="0.65" stroke-width="3"/>
  <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="10 10"/>
  ${particles}
</svg>`;
}

/**
 * Generates a matching grayscale depth-map SVG (near = white, far = black)
 * aligned with the focal subject center so 2.5D displacement matches the artwork.
 */
function buildProceduralDepthSvg(req: GenerateDepthLayersRequest): string {
  const rand = deterministicRand(req.seed);
  const w = req.width;
  const h = req.height;
  const cx = Math.round(w * (0.46 + rand() * 0.08));
  const cy = Math.round(h * 0.43);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <radialGradient id="depthField" cx="${Math.round((cx / w) * 100)}%" cy="${Math.round((cy / h) * 100)}%" r="58%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="28%" stop-color="#CFCFCF"/>
      <stop offset="60%" stop-color="#585858"/>
      <stop offset="100%" stop-color="#050505"/>
    </radialGradient>
    <linearGradient id="floorDepth" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.65"/>
      <stop offset="65%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#B0B0B0" stop-opacity="0.45"/>
    </linearGradient>
    <filter id="dBlur" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="20"/>
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="#050505"/>
  <rect width="${w}" height="${h}" fill="url(#depthField)"/>
  <circle cx="${cx}" cy="${cy}" r="190" fill="#F8F8F8" filter="url(#dBlur)"/>
  <rect width="${w}" height="${h}" fill="url(#floorDepth)"/>
</svg>`;
}

/**
 * Generates an image layer (Flux / SDXL / procedural SVG) paired with a Depth Anything V2
 * (or aligned procedural grayscale) depth map for 2.5D parallax rendering.
 */
export async function generateDepthLayerAssets(
  req: GenerateDepthLayersRequest
): Promise<GenerateDepthLayersResponse> {
  const assetId = `dl-${randomUUID().slice(0, 8)}`;
  const assetsDir = path.join(config.renderOutputDir, "assets");
  await fs.mkdir(assetsDir, { recursive: true });

  // Attempt remote Flux/SDXL generation first
  const remoteImg = await tryGenerateRemoteImage(req, assetsDir, assetId);
  let imageFilename: string;
  let imagePath: string;
  let imageProviderUsed: string;
  let imageRemoteUrl: string | undefined;

  if (remoteImg) {
    imageFilename = remoteImg.filename;
    imagePath = remoteImg.filePath;
    imageProviderUsed = remoteImg.providerUsed;
    imageRemoteUrl = remoteImg.remoteUrl;
  } else {
    imageFilename = `${assetId}-image.svg`;
    imagePath = path.join(assetsDir, imageFilename);
    await fs.writeFile(imagePath, buildProceduralLayerSvg(req), "utf-8");
    imageProviderUsed = "procedural-svg";
  }

  // Attempt remote Depth Anything V2 generation next
  const remoteDepth = await tryGenerateRemoteDepthMap(
    imagePath,
    imageRemoteUrl,
    req,
    assetsDir,
    assetId
  );
  let depthFilename: string;
  let depthProviderUsed: string;

  if (remoteDepth) {
    depthFilename = remoteDepth.filename;
    depthProviderUsed = remoteDepth.providerUsed;
  } else {
    depthFilename = `${assetId}-depth.svg`;
    await fs.writeFile(path.join(assetsDir, depthFilename), buildProceduralDepthSvg(req), "utf-8");
    depthProviderUsed = "procedural-depth";
  }

  return {
    assetId,
    sceneId: req.sceneId,
    prompt: req.prompt,
    imageUrl: `${config.publicApiUrl}/api/v1/assets/${imageFilename}`,
    depthMapUrl: `${config.publicApiUrl}/api/v1/assets/${depthFilename}`,
    imageProviderUsed,
    depthProviderUsed,
    width: req.width,
    height: req.height,
    seed: req.seed,
    parallaxRecommendations: {
      displacementScale: depthProviderUsed.startsWith("depth-anything-v2") ? 0.55 : 0.35,
      midgroundZ: -2.0,
      subjectZ: 0.1,
      foregroundZ: 2.3,
    },
  };
}
