import { NextRequest, NextResponse } from "next/server";
import {
  CAMERA_PRESETS,
  LOOK_PRESETS,
  type VideoAspectRatio,
} from "@/lib/ai-video-models";

export const runtime = "nodejs";
export const maxDuration = 45;

export interface DirectorShotPlan {
  id: string;
  order: number;
  role: "HOOK" | "ESTABLISH" | "ACTION" | "TWIST" | "CLIMAX" | "OUTRO";
  title: string;
  prompt: string;
  narration: string;
  cameraId: string;
  lookId: string;
  durationSec: number;
  sfx: string;
  transition: "cut" | "whip" | "fade" | "zoom";
}

export interface DirectorPlanResponse {
  id: string;
  title: string;
  logline: string;
  visualAnchor: string;
  aspectRatio: VideoAspectRatio;
  totalDurationSec: number;
  lookId: string;
  providerUsed: string;
  shots: DirectorShotPlan[];
}

export async function GET() {
  return NextResponse.json({
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

function buildDeterministicEnhancedPrompt(rawPrompt: string, cameraId?: string, lookId?: string): string {
  const cam = CAMERA_PRESETS.find((c) => c.id === cameraId) ?? CAMERA_PRESETS[0];
  const look = LOOK_PRESETS.find((l) => l.id === lookId) ?? LOOK_PRESETS[0];
  const clean = rawPrompt.trim().replace(/[.\s]+$/, "");
  return `${clean}. Ultra-detailed cinematic frame, rich physical textures, atmospheric volumetric lighting with subtle suspended particles and crisp rim highlights. ${cam.promptSuffix}. ${look.promptSuffix}. Cohesive natural motion, high dynamic range, zero text overlays, no watermarks.`;
}

function buildDeterministicDirectorPlan(params: {
  idea: string;
  totalDurationSec: number;
  aspectRatio: VideoAspectRatio;
  pacing: "viral-fast" | "trailer-punch" | "cinematic-slow";
  lookId: string;
}): DirectorPlanResponse {
  const { idea, totalDurationSec, aspectRatio, pacing, lookId } = params;
  const cleanIdea = idea.trim().replace(/[?.!]+$/, "");
  const look = LOOK_PRESETS.find((l) => l.id === lookId) ?? LOOK_PRESETS[0];

  const shotCount =
    totalDurationSec <= 15 ? 3 : totalDurationSec <= 30 ? 4 : totalDurationSec <= 45 ? 5 : 6;
  const shotDur = totalDurationSec <= 25 ? 5 : pacing === "cinematic-slow" ? 10 : 6;

  const blueprints: Array<{
    role: DirectorShotPlan["role"];
    title: string;
    cameraId: string;
    transition: DirectorShotPlan["transition"];
    sfx: string;
    visualTemplate: string;
    narrationTemplate: string;
  }> = [
    {
      role: "HOOK",
      title: "Pattern-Interrupt Open",
      cameraId: pacing === "cinematic-slow" ? "slow-dolly" : "crash-zoom-in",
      transition: "zoom",
      sfx: "bass-drop",
      visualTemplate: `Extreme dramatic opening frame of ${cleanIdea}, explosive depth and stark rim lighting immediately pulling focus to the central subject, mist drifting through intense light shafts`,
      narrationTemplate: `Wait until you see what happens in ${cleanIdea.toLowerCase()}.`,
    },
    {
      role: "ESTABLISH",
      title: "World Scale Reveal",
      cameraId: "crane-up",
      transition: "whip",
      sfx: "whoosh",
      visualTemplate: `Sweeping wide establishing cinema shot revealing the full breathtaking environment of ${cleanIdea}, tiny foreground silhouettes giving monumental scale, layered atmospheric haze`,
      narrationTemplate: `At first glance, everything looks still — until the scale hits you.`,
    },
    {
      role: "ACTION",
      title: "Momentum Sequence",
      cameraId: pacing === "viral-fast" ? "fpv-drone" : "handheld-follow",
      transition: "cut",
      sfx: "riser",
      visualTemplate: `Dynamic kinetic tracking shot racing right through the core action of ${cleanIdea}, flying debris and volumetric sparks streaking past the lens, natural motion blur`,
      narrationTemplate: `Seconds later, the entire scene accelerates past the point of no return.`,
    },
    {
      role: "TWIST",
      title: "Suspended Reveal",
      cameraId: "bullet-time",
      transition: "whip",
      sfx: "shutter",
      visualTemplate: `Surreal frozen mid-air reveal highlighting the hidden centerpiece detail of ${cleanIdea}, glowing reflections dancing across wet metallic and glass surfaces`,
      narrationTemplate: `Right at the edge of impact, time nearly freezes — exposing the secret inside.`,
    },
    {
      role: "CLIMAX",
      title: "Peak Spectacle",
      cameraId: "low-angle-hero",
      transition: "zoom",
      sfx: "bass-drop",
      visualTemplate: `Monumental low-angle climax of ${cleanIdea}, towering volumetric glow erupting behind the hero silhouette, crisp dramatic shadows and flying embers`,
      narrationTemplate: `Every force locks into place in one unforgettable cinematic peak.`,
    },
    {
      role: "OUTRO",
      title: "Lingering Final Frame",
      cameraId: "orbit-360",
      transition: "fade",
      sfx: "whoosh",
      visualTemplate: `Serene closing shot of ${cleanIdea} bathed in calm atmospheric backlight, subtle floating dust particles slowly settling as camera drifts cleanly outward`,
      narrationTemplate: `A single frame that stays with you long after the screen fades.`,
    },
  ];

  const selected = blueprints.slice(0, shotCount);
  // Ensure we always include OUTRO on last shot when >= 4
  if (shotCount >= 3 && shotCount < blueprints.length) {
    selected[selected.length - 1] = blueprints[blueprints.length - 1];
  }

  const shots: DirectorShotPlan[] = selected.map((bp, idx) => ({
    id: `shot-${Date.now().toString(36)}-${idx + 1}`,
    order: idx,
    role: bp.role,
    title: bp.title,
    prompt: `${bp.visualTemplate}. ${look.promptSuffix}.`,
    narration: bp.narrationTemplate,
    cameraId: bp.cameraId,
    lookId,
    durationSec: shotDur,
    sfx: bp.sfx,
    transition: bp.transition,
  }));

  const titleWords = cleanIdea
    .split(/\s+/)
    .slice(0, 6)
    .join(" ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    id: `dir-${Date.now().toString(36)}`,
    title: titleWords || "Untitled AI Film",
    logline: `A ${shotCount}-shot autonomous ${look.label} short directed around: ${cleanIdea}.`,
    visualAnchor: `${look.label} · Consistent palette, crisp volumetric lighting, coherent subject continuity`,
    aspectRatio,
    totalDurationSec: shots.reduce((sum, s) => sum + s.durationSec, 0),
    lookId,
    providerUsed: "autonomous-director-local",
    shots,
  };
}

interface DirectorRequestBody {
  action?: "plan" | "enhance";
  idea?: string;
  prompt?: string;
  cameraId?: string;
  lookId?: string;
  aspectRatio?: VideoAspectRatio;
  totalDurationSec?: number;
  pacing?: "viral-fast" | "trailer-punch" | "cinematic-slow";
}

export async function POST(request: NextRequest) {
  let body: DirectorRequestBody;
  try {
    body = (await request.json()) as DirectorRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const openaiKey = request.headers.get("x-openai-key")?.trim() || process.env.OPENAI_API_KEY?.trim() || "";
  const geminiKey = request.headers.get("x-gemini-key")?.trim() || process.env.GEMINI_API_KEY?.trim() || "";

  // Mode 1: Single-prompt cinematic enhancer
  if (body.action === "enhance") {
    const rawPrompt = (body.prompt ?? "").trim();
    if (rawPrompt.length < 3) {
      return NextResponse.json({ error: "Enter a prompt to enhance." }, { status: 400 });
    }

    if (openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openaiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4o-mini",
            temperature: 0.8,
            messages: [
              {
                role: "system",
                content:
                  "You are an elite film director writing prompts for AI video diffusion models (Kling, Hailuo, Veo, Wan). Upgrade the user prompt into one crisp, vivid, 45-70 word prompt with concrete subject motion, camera lens/movement, lighting, textures, and atmosphere. Output ONLY the enhanced prompt text.",
              },
              { role: "user", content: rawPrompt },
            ],
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const enhanced = data.choices?.[0]?.message?.content?.trim();
          if (enhanced) {
            return NextResponse.json({ prompt: enhanced, providerUsed: "openai" });
          }
        }
      } catch {
        // fall through to deterministic enhancer
      }
    }

    return NextResponse.json({
      prompt: buildDeterministicEnhancedPrompt(rawPrompt, body.cameraId, body.lookId),
      providerUsed: "local-cinema-enhancer",
    });
  }

  // Mode 2: Full autonomous multi-shot video production plan
  const idea = (body.idea ?? "").trim();
  if (idea.length < 4) {
    return NextResponse.json({ error: "Describe your video idea (at least 4 characters)." }, { status: 400 });
  }

  const aspectRatio: VideoAspectRatio = body.aspectRatio ?? "9:16";
  const totalDurationSec = Math.max(15, Math.min(60, Number(body.totalDurationSec ?? 30)));
  const pacing = body.pacing ?? "viral-fast";
  const lookId = body.lookId ?? LOOK_PRESETS[0].id;
  const targetShots = totalDurationSec <= 15 ? 3 : totalDurationSec <= 30 ? 4 : totalDurationSec <= 45 ? 5 : 6;
  const validCameraIds = CAMERA_PRESETS.map((c) => c.id).join(", ");

  const systemPrompt = [
    "You are an autonomous film director creating cohesive multi-shot AI video plans for Kling / Hailuo / Wan.",
    `Return strict JSON with keys: title, logline, visualAnchor, shots (exactly ${targetShots} items).`,
    "Each shot object MUST have: role (HOOK|ESTABLISH|ACTION|TWIST|CLIMAX|OUTRO), title (2-4 words), prompt (vivid 35-55 word visual prompt with consistent subject/lighting), narration (short 1-sentence voiceover), cameraId (pick strictly from: " + validCameraIds + "), durationSec (5 or 6 or 10), sfx (bass-drop|whoosh|shutter|riser|heartbeat), transition (cut|whip|fade|zoom).",
  ].join("\n");

  const userPrompt = `Idea: ${idea}\nAspect ratio: ${aspectRatio}\nTarget length: ${totalDurationSec}s\nPacing: ${pacing}\nLook style ID: ${lookId}`;

  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          response_format: { type: "json_object" },
          temperature: 0.78,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            title?: string;
            logline?: string;
            visualAnchor?: string;
            shots?: Array<Partial<DirectorShotPlan>>;
          };
          if (Array.isArray(parsed.shots) && parsed.shots.length >= 2) {
            const validRoles: DirectorShotPlan["role"][] = [
              "HOOK",
              "ESTABLISH",
              "ACTION",
              "TWIST",
              "CLIMAX",
              "OUTRO",
            ];
            const shots: DirectorShotPlan[] = parsed.shots.slice(0, 6).map((s, idx) => ({
              id: `shot-${Date.now().toString(36)}-${idx + 1}`,
              order: idx,
              role: validRoles.includes(s.role as DirectorShotPlan["role"])
                ? (s.role as DirectorShotPlan["role"])
                : idx === 0
                ? "HOOK"
                : "ACTION",
              title: s.title?.trim() || `Shot ${idx + 1}`,
              prompt: s.prompt?.trim() || `${idea}, cinematic shot ${idx + 1}`,
              narration: s.narration?.trim() || "",
              cameraId: CAMERA_PRESETS.some((c) => c.id === s.cameraId)
                ? String(s.cameraId)
                : CAMERA_PRESETS[idx % CAMERA_PRESETS.length].id,
              lookId,
              durationSec: [5, 6, 10].includes(Number(s.durationSec)) ? Number(s.durationSec) : 5,
              sfx: s.sfx || "whoosh",
              transition: (["cut", "whip", "fade", "zoom"].includes(String(s.transition))
                ? s.transition
                : "cut") as DirectorShotPlan["transition"],
            }));
            return NextResponse.json({
              id: `dir-${Date.now().toString(36)}`,
              title: parsed.title || idea.slice(0, 48),
              logline: parsed.logline || idea,
              visualAnchor: parsed.visualAnchor || "Consistent cinematic look",
              aspectRatio,
              totalDurationSec: shots.reduce((sum, s) => sum + s.durationSec, 0),
              lookId,
              providerUsed: "openai",
              shots,
            } satisfies DirectorPlanResponse);
          }
        }
      }
    } catch {
      // fall through cleanly
    }
  }

  if (geminiKey) {
    try {
      const geminiModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.78 },
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            title?: string;
            logline?: string;
            visualAnchor?: string;
            shots?: Array<Partial<DirectorShotPlan>>;
          };
          if (Array.isArray(parsed.shots) && parsed.shots.length >= 2) {
            const validRoles: DirectorShotPlan["role"][] = [
              "HOOK",
              "ESTABLISH",
              "ACTION",
              "TWIST",
              "CLIMAX",
              "OUTRO",
            ];
            const shots: DirectorShotPlan[] = parsed.shots.slice(0, 6).map((s, idx) => ({
              id: `shot-${Date.now().toString(36)}-${idx + 1}`,
              order: idx,
              role: validRoles.includes(s.role as DirectorShotPlan["role"])
                ? (s.role as DirectorShotPlan["role"])
                : idx === 0
                ? "HOOK"
                : "ACTION",
              title: s.title?.trim() || `Shot ${idx + 1}`,
              prompt: s.prompt?.trim() || `${idea}, cinematic shot ${idx + 1}`,
              narration: s.narration?.trim() || "",
              cameraId: CAMERA_PRESETS.some((c) => c.id === s.cameraId)
                ? String(s.cameraId)
                : CAMERA_PRESETS[idx % CAMERA_PRESETS.length].id,
              lookId,
              durationSec: [5, 6, 10].includes(Number(s.durationSec)) ? Number(s.durationSec) : 5,
              sfx: s.sfx || "whoosh",
              transition: (["cut", "whip", "fade", "zoom"].includes(String(s.transition))
                ? s.transition
                : "cut") as DirectorShotPlan["transition"],
            }));
            return NextResponse.json({
              id: `dir-${Date.now().toString(36)}`,
              title: parsed.title || idea.slice(0, 48),
              logline: parsed.logline || idea,
              visualAnchor: parsed.visualAnchor || "Consistent cinematic look",
              aspectRatio,
              totalDurationSec: shots.reduce((sum, s) => sum + s.durationSec, 0),
              lookId,
              providerUsed: `gemini:${geminiModel}`,
              shots,
            } satisfies DirectorPlanResponse);
          }
        }
      }
    } catch {
      // fall through cleanly
    }
  }

  return NextResponse.json(
    buildDeterministicDirectorPlan({
      idea,
      totalDurationSec,
      aspectRatio,
      pacing,
      lookId,
    })
  );
}
