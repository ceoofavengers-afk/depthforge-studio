import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

interface StatusBody {
  provider?: "fal" | "replicate";
  statusUrl?: string;
  responseUrl?: string;
  replicatePredictionId?: string;
}

function isAllowedFalUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && parsed.hostname === "queue.fal.run";
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let body: StatusBody;
  try {
    body = (await request.json()) as StatusBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.provider === "fal") {
    const falKey = request.headers.get("x-fal-key")?.trim() || process.env.FAL_KEY?.trim() || "";
    if (!falKey) {
      return NextResponse.json({ error: "Missing fal.ai API key." }, { status: 401 });
    }
    if (!isAllowedFalUrl(body.statusUrl) || !isAllowedFalUrl(body.responseUrl)) {
      return NextResponse.json({ error: "Invalid fal.ai status URL." }, { status: 400 });
    }

    const statusRes = await fetch(body.statusUrl!, {
      headers: { Authorization: `Key ${falKey}` },
      cache: "no-store",
    });

    if (!statusRes.ok) {
      const text = await statusRes.text().catch(() => statusRes.statusText);
      return NextResponse.json({ status: "failed", error: `fal status ${statusRes.status}: ${text}` }, { status: 502 });
    }

    const statusData = (await statusRes.json()) as {
      status?: string;
      logs?: Array<{ message?: string }>;
      queue_position?: number;
    };

    if (statusData.status === "COMPLETED") {
      const resultRes = await fetch(body.responseUrl!, {
        headers: { Authorization: `Key ${falKey}` },
        cache: "no-store",
      });
      const resultData = (await resultRes.json().catch(() => ({}))) as {
        video?: { url?: string };
        detail?: unknown;
        error?: string;
      };
      if (!resultRes.ok || !resultData.video?.url) {
        return NextResponse.json({
          status: "failed",
          progress: 100,
          error:
            typeof resultData.detail === "string"
              ? resultData.detail
              : resultData.error || "Generation completed without a video URL.",
        });
      }
      return NextResponse.json({
        status: "completed",
        progress: 100,
        statusMessage: "AI video ready",
        videoUrl: resultData.video.url,
      });
    }

    if (statusData.status === "IN_QUEUE") {
      return NextResponse.json({
        status: "queued",
        progress: 18,
        statusMessage:
          typeof statusData.queue_position === "number"
            ? `In GPU queue (position #${statusData.queue_position + 1})…`
            : "Waiting in GPU queue…",
      });
    }

    const lastLog = statusData.logs?.[statusData.logs.length - 1]?.message;
    return NextResponse.json({
      status: "generating",
      progress: 58,
      statusMessage: lastLog ? lastLog.slice(0, 80) : "Rendering AI video frames on GPU…",
    });
  }

  if (body.provider === "replicate") {
    const repToken =
      request.headers.get("x-replicate-token")?.trim() ||
      process.env.REPLICATE_API_TOKEN?.trim() ||
      "";
    if (!repToken) {
      return NextResponse.json({ error: "Missing Replicate API token." }, { status: 401 });
    }
    const id = (body.replicatePredictionId ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!id) {
      return NextResponse.json({ error: "Invalid prediction ID." }, { status: 400 });
    }

    const repRes = await fetch(`https://api.replicate.com/v1/predictions/${id}`, {
      headers: { Authorization: `Bearer ${repToken}` },
      cache: "no-store",
    });
    const repData = (await repRes.json().catch(() => ({}))) as {
      status?: string;
      output?: string | string[];
      error?: string;
      logs?: string;
    };

    if (!repRes.ok) {
      return NextResponse.json({ status: "failed", error: `Replicate status ${repRes.status}` }, { status: 502 });
    }

    if (repData.status === "succeeded") {
      const videoUrl = Array.isArray(repData.output) ? repData.output[0] : repData.output;
      if (!videoUrl) {
        return NextResponse.json({ status: "failed", progress: 100, error: "No video URL returned." });
      }
      return NextResponse.json({
        status: "completed",
        progress: 100,
        statusMessage: "AI video ready",
        videoUrl,
      });
    }

    if (repData.status === "failed" || repData.status === "canceled") {
      return NextResponse.json({
        status: "failed",
        progress: 100,
        error: repData.error || `Generation ${repData.status}.`,
      });
    }

    if (repData.status === "starting") {
      return NextResponse.json({
        status: "queued",
        progress: 20,
        statusMessage: "Warming up GPU model…",
      });
    }

    return NextResponse.json({
      status: "generating",
      progress: 62,
      statusMessage: "Generating AI video frames…",
    });
  }

  return NextResponse.json({ error: "Unsupported provider." }, { status: 400 });
}
