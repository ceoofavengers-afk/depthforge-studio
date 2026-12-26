import { NextRequest, NextResponse } from "next/server";
import { AI_VIDEO_MODELS, CAMERA_PRESETS, LOOK_PRESETS, type VideoAspectRatio } from "@/lib/ai-video-models";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({
    falConfigured: Boolean(process.env.FAL_KEY?.trim()),
    replicateConfigured: Boolean(process.env.REPLICATE_API_TOKEN?.trim()),
  });
}

interface CreateJobBody {
  prompt?: string;
  modelId?: string;
  cameraId?: string;
  lookId?: string;
  aspectRatio?: VideoAspectRatio;
  durationSec?: number;
  imageDataUrl?: string;
}

export async function POST(request: NextRequest) {
  let body: CreateJobBody;
  try {
    body = (await request.json()) as CreateJobBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawPrompt = (body.prompt ?? "").trim();
  if (rawPrompt.length < 3) {
    return NextResponse.json({ error: "Please enter a video prompt (at least 3 characters)." }, { status: 400 });
  }

  const model = AI_VIDEO_MODELS.find((m) => m.id === body.modelId) ?? AI_VIDEO_MODELS[0];
  const camera = CAMERA_PRESETS.find((c) => c.id === body.cameraId);
  const look = LOOK_PRESETS.find((l) => l.id === body.lookId);
  const aspectRatio: VideoAspectRatio =
    body.aspectRatio && model.aspectRatios.includes(body.aspectRatio) ? body.aspectRatio : "9:16";
  const durationSec =
    body.durationSec && model.durations.includes(body.durationSec)
      ? body.durationSec
      : model.defaultDuration;

  const hasImage = Boolean(body.imageDataUrl && body.imageDataUrl.startsWith("data:image/"));
  if (model.supportsT2V === false && !hasImage) {
    return NextResponse.json(
      { error: `${model.label} requires a start frame image. Upload an image or pick a Text-to-Video model like Kling 2.5 Turbo Pro.` },
      { status: 400 }
    );
  }

  const fullPrompt = [
    rawPrompt,
    camera ? `Camera direction: ${camera.promptSuffix}.` : "",
    look ? `Visual style: ${look.promptSuffix}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (model.provider === "fal") {
    const falKey = request.headers.get("x-fal-key")?.trim() || process.env.FAL_KEY?.trim() || "";
    if (!falKey) {
      return NextResponse.json(
        {
          error: "NO_FAL_KEY",
          message:
            "Add a fal.ai API key in the Key menu (or set FAL_KEY in Vercel Environment Variables) to generate real Kling / Hailuo AI videos.",
        },
        { status: 401 }
      );
    }

    const targetEndpoint = hasImage && model.i2vEndpoint ? model.i2vEndpoint : model.endpoint;
    const payload: Record<string, unknown> = {
      prompt: fullPrompt,
      duration: String(durationSec),
    };

    if (targetEndpoint.includes("minimax")) {
      payload.prompt_optimizer = true;
      if (hasImage) {
        payload.image_url = body.imageDataUrl;
      }
      if (targetEndpoint.includes("hailuo-02-fast")) {
        delete payload.duration;
      }
    } else {
      // Kling endpoints
      payload.aspect_ratio = aspectRatio;
      if (hasImage) {
        payload.image_url = body.imageDataUrl;
      }
    }

    const falRes = await fetch(`https://queue.fal.run/${targetEndpoint}`, {
      method: "POST",
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const falData = (await falRes.json().catch(() => ({}))) as {
      request_id?: string;
      status_url?: string;
      response_url?: string;
      detail?: unknown;
      error?: string;
    };

    if (!falRes.ok || !falData.request_id) {
      const detailText =
        typeof falData.detail === "string"
          ? falData.detail
          : falData.error || JSON.stringify(falData.detail ?? falData);
      return NextResponse.json(
        { error: `fal.ai error (${falRes.status}): ${detailText}` },
        { status: falRes.status >= 400 ? falRes.status : 502 }
      );
    }

    return NextResponse.json({
      id: falData.request_id,
      provider: "fal",
      modelId: model.id,
      status: "queued",
      statusUrl: falData.status_url,
      responseUrl: falData.response_url,
    });
  }

  // Replicate provider
  const repToken =
    request.headers.get("x-replicate-token")?.trim() ||
    process.env.REPLICATE_API_TOKEN?.trim() ||
    "";
  if (!repToken) {
    return NextResponse.json(
      {
        error: "NO_REPLICATE_TOKEN",
        message:
          "Add a Replicate API token in the Key menu (or set REPLICATE_API_TOKEN in Vercel Environment Variables) to generate Wan AI videos.",
      },
      { status: 401 }
    );
  }

  const sizeMap: Record<VideoAspectRatio, string> = {
    "9:16": "720*1280",
    "16:9": "1280*720",
    "1:1": "960*960",
  };
  const repInput: Record<string, unknown> = model.id === "wan-2.1-fast"
    ? {
        prompt: fullPrompt,
        aspect_ratio: aspectRatio,
      }
    : {
        prompt: fullPrompt,
        size: sizeMap[aspectRatio],
        duration: durationSec,
      };

  const repRes = await fetch(`https://api.replicate.com/v1/models/${model.endpoint}/predictions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${repToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ input: repInput }),
  });

  const repData = (await repRes.json().catch(() => ({}))) as {
    id?: string;
    detail?: string;
    error?: string;
  };

  if (!repRes.ok || !repData.id) {
    return NextResponse.json(
      { error: `Replicate error (${repRes.status}): ${repData.detail || repData.error || "Request failed"}` },
      { status: repRes.status >= 400 ? repRes.status : 502 }
    );
  }

  return NextResponse.json({
    id: repData.id,
    provider: "replicate",
    modelId: model.id,
    status: "queued",
    replicatePredictionId: repData.id,
  });
}
