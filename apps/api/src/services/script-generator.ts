import { randomUUID } from "node:crypto";
import type { GeneratedScript, GenerateScriptRequest, ScriptBeat } from "@depthforge/shared";
import { config } from "../config.js";

function cleanTopicTitle(topic: string): string {
  const trimmed = topic.trim().replace(/[?.!]+$/, "");
  if (trimmed.length <= 56) return trimmed;
  return `${trimmed.slice(0, 53)}...`;
}

/**
 * Deterministic Zack D. Films-style viral retention script builder.
 * Structured as Hook -> Setup -> Escalation -> Twist -> Payoff -> CTA (~2.6 words/sec).
 */
function buildDeterministicScript(req: GenerateScriptRequest): GeneratedScript {
  const cleanTopic = req.topic.trim().replace(/[?.!]+$/, "");
  const scaleFactor = Math.max(0.45, Math.min(1.5, req.targetDurationSec / 60));

  const hookMap = {
    "curiosity-shock": `Wait — what actually happens when you look closely at ${cleanTopic}? Most people guess completely wrong.`,
    "scientific-explainer": `In the next ${Math.round(req.targetDurationSec)} seconds, you are going to see the hidden physics behind ${cleanTopic}.`,
    "story-thriller": `Nobody realizes how close ${cleanTopic} comes to total failure — until one tiny mechanism snaps into action.`,
    "fast-mythbust": `Stop believing the biggest myth about ${cleanTopic}. Here is what is really happening under the surface.`,
  };

  const rawBeats: Array<{ beat: ScriptBeat["beat"]; text: string; weight: number; note: string }> = [
    {
      beat: "hook",
      text: hookMap[req.tone],
      weight: 0.14,
      note: "Pattern interrupt in first 2.5s with high-contrast 2.5D dolly-in.",
    },
    {
      beat: "setup",
      text: `Picture zooming straight inside the cutaway layer. At first, everything looks locked in calm equilibrium — two opposing forces pressing on a microscopic boundary.`,
      weight: 0.2,
      note: "Establish spatial cross-section and clear visual stakes.",
    },
    {
      beat: "escalation",
      text: `The moment conditions shift, pressure builds exponentially. Every millisecond, energy stacks against the outer shell while invisible shockwaves ripple outward through the frame.`,
      weight: 0.24,
      note: "Ramp camera speed + add whip-pan transition to prevent drop-off at 15s.",
    },
    {
      beat: "twist",
      text: `And here is the crazy part nobody talks about: instead of breaking, a hidden relief mechanism triggers automatically — flipping the entire force vector in a fraction of a second.`,
      weight: 0.22,
      note: "Mid-video re-hook with iris reveal and numeric metric callout.",
    },
    {
      beat: "payoff",
      text: `Once both sides snap back into balance, the whole system stabilizes cleanly. That tiny split-second reaction is the only reason ${cleanTopic} works the way it does.`,
      weight: 0.12,
      note: "Satisfying visual equilibrium payoff.",
    },
  ];

  if (req.includeCta) {
    rawBeats.push({
      beat: "cta",
      text: `Follow right now for more wild 60-second 2.5D breakdowns — and drop the next question you want us to slice open.`,
      weight: 0.08,
      note: "Loopable outro CTA inside Reels/Shorts safe zone.",
    });
  }

  const beats: ScriptBeat[] = rawBeats.map((b, idx) => ({
    id: `beat-${idx + 1}`,
    beat: b.beat,
    text: b.text,
    estimatedSec: Number(Math.max(3.2, req.targetDurationSec * b.weight * (scaleFactor > 1 ? 1 : 1)).toFixed(1)),
    retentionNote: b.note,
  }));

  const fullNarration = beats.map((b) => b.text).join(" ");
  const wordCount = fullNarration.split(/\s+/).filter(Boolean).length;
  const estimatedDurationSec = Number(Math.max(12, Math.round(wordCount / 2.65)).toFixed(1));

  return {
    id: `scr-${randomUUID().slice(0, 8)}`,
    topic: req.topic,
    title: cleanTopicTitle(req.topic),
    hook: beats[0].text,
    fullNarration,
    cta: req.includeCta ? beats[beats.length - 1].text : "",
    estimatedDurationSec,
    wordCount,
    tone: req.tone,
    beats,
    provider: "deterministic-retention-engine",
  };
}

/**
 * Generates a viral short-form script using OpenAI/Gemini when API keys are set,
 * otherwise cleanly falls back to the deterministic retention-arc builder.
 */
export async function generateViralScript(req: GenerateScriptRequest): Promise<GeneratedScript> {
  if (config.llmProvider === "openai" && config.openaiApiKey) {
    try {
      const prompt = [
        `Write a punchy ${req.targetDurationSec}-second vertical YouTube Short / Instagram Reel script in the style of Zack D. Films.`,
        `Topic: ${req.topic}`,
        `Tone: ${req.tone}`,
        req.audience ? `Audience: ${req.audience}` : "",
        `Return ONLY valid JSON with keys: title, hook, cta, beats (array of {beat, text, estimatedSec, retentionNote}) where beat is one of hook|setup|escalation|twist|payoff|cta.`,
      ]
        .filter(Boolean)
        .join("\n");

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: config.openaiModel,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "You are a viral short-form retention scriptwriter. Return strict JSON." },
            { role: "user", content: prompt },
          ],
          temperature: 0.75,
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
            hook?: string;
            cta?: string;
            beats?: Array<{ beat: ScriptBeat["beat"]; text: string; estimatedSec?: number; retentionNote?: string }>;
          };
          if (parsed.beats?.length) {
            const beats: ScriptBeat[] = parsed.beats.map((b, i) => ({
              id: `beat-${i + 1}`,
              beat: b.beat,
              text: b.text,
              estimatedSec: b.estimatedSec ?? 8,
              retentionNote: b.retentionNote,
            }));
            const fullNarration = beats.map((b) => b.text).join(" ");
            const wordCount = fullNarration.split(/\s+/).filter(Boolean).length;
            return {
              id: `scr-${randomUUID().slice(0, 8)}`,
              topic: req.topic,
              title: parsed.title ?? cleanTopicTitle(req.topic),
              hook: parsed.hook ?? beats[0].text,
              fullNarration,
              cta: parsed.cta ?? beats[beats.length - 1].text,
              estimatedDurationSec: Number((wordCount / 2.65).toFixed(1)),
              wordCount,
              tone: req.tone,
              beats,
              provider: `openai:${config.openaiModel}`,
            };
          }
        }
      }
    } catch {
      // Fall through cleanly to deterministic engine
    }
  }

  return buildDeterministicScript(req);
}
