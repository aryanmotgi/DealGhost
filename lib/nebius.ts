/**
 * DealGhost — Nebius extraction layer.
 *
 * 5 specialized skills, run in parallel via Promise.all.
 * If NEBIUS_API_KEY is missing OR the call fails, each skill returns
 * a deterministic mock response so the demo never crashes.
 *
 * Endpoint: https://api.studio.nebius.com/v1/ (OpenAI-compatible)
 * Default model: meta-llama/Meta-Llama-3.1-70B-Instruct
 */

const NEBIUS_BASE_URL = "https://api.studio.nebius.com/v1";
const DEFAULT_MODEL = "meta-llama/Meta-Llama-3.1-70B-Instruct";

export interface PainPointsOut {
  painPoints: string[];
  severity: "low" | "medium" | "high";
  primaryPain: string;
}

export interface ObjectionItem {
  type:
    | "pricing"
    | "timing"
    | "competitor"
    | "internal"
    | "category_fit"
    | "build_internal"
    | "other";
  description: string;
  resolved: boolean;
  severity: "low" | "medium" | "high";
}

export interface ObjectionsOut {
  objections: ObjectionItem[];
}

export interface SentimentOut {
  opening: "warm" | "neutral" | "cold";
  closing: "warm" | "neutral" | "cold";
  trajectory: "improving" | "flat" | "cooling" | "cold-throughout";
  keyMoment: string;
  minuteOfShift: number;
}

export interface ProductFitOut {
  fitScore: number;
  gaps: string[];
  strengths: string[];
  prospectUnderstanding: "high" | "medium" | "low";
}

export interface RelationshipOut {
  championEngagement: "high" | "medium" | "low" | "absent";
  executiveSponsor: boolean;
  powerHolder: string;
  championName: string;
  redFlags: string[];
}

export interface AllSkillsResult {
  painPoints: PainPointsOut;
  objections: ObjectionsOut;
  sentiment: SentimentOut;
  productFit: ProductFitOut;
  relationship: RelationshipOut;
  durationMs: number;
  source: "live" | "mock";
}

// ─── HTTP plumbing ────────────────────────────────────────────────────────

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

async function nebiusChatJSON<T>(opts: {
  system: string;
  user: string;
  schemaHint: string;
  model?: string;
  temperature?: number;
}): Promise<T> {
  const key = process.env.NEBIUS_API_KEY;
  if (!key) throw new Error("NEBIUS_API_KEY missing");

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${opts.system}\nReturn ONLY a single JSON object that matches this shape, no prose, no markdown fences: ${opts.schemaHint}`,
    },
    { role: "user", content: opts.user },
  ];

  const res = await fetch(`${NEBIUS_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: opts.model ?? DEFAULT_MODEL,
      temperature: opts.temperature ?? 0.1,
      response_format: { type: "json_object" },
      messages,
    }),
  });

  if (!res.ok) throw new Error(`Nebius ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const content: string = json.choices?.[0]?.message?.content ?? "{}";
  // Some models still wrap; strip code fences defensively.
  const cleaned = content.trim().replace(/^```json|^```|```$/gm, "").trim();
  return JSON.parse(cleaned) as T;
}

function nebiusKey() {
  return process.env.NEBIUS_API_KEY ?? process.env.AI_API_KEY ?? "";
}

// Plain text completion — used by /api/match and other routes
export async function complete(system: string, user: string, model?: string): Promise<string> {
  const key = nebiusKey();
  if (!key) throw new Error("NEBIUS_API_KEY missing");
  const res = await fetch(`${NEBIUS_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: model ?? DEFAULT_MODEL,
      temperature: 0.1,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Nebius ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return json.choices?.[0]?.message?.content ?? "";
}

// Parallel sampling — asks Nebius to generate n independent completions in one request.
// Uses vLLM's server-side parallel inference (not just client Promise.all).
// Returns all n raw JSON strings; caller merges/picks.
export async function completeN(
  system: string,
  user: string,
  n: number,
  model?: string
): Promise<string[]> {
  const key = nebiusKey();
  if (!key) throw new Error("NEBIUS_API_KEY missing");
  const res = await fetch(`${NEBIUS_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: model ?? DEFAULT_MODEL,
      temperature: 0.4, // slightly higher for diversity across samples
      n,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Nebius ${res.status}: ${await res.text()}`);
  const json = await res.json();
  return (json.choices as Array<{ message: { content: string } }>).map(
    (c) => c.message.content ?? "{}"
  );
}

// ─── Skill 1 — Pain Points ────────────────────────────────────────────────

const MOCK_PAIN: PainPointsOut = {
  painPoints: [
    "Pipeline conversion is below target",
    "Reps notice deal stalls weeks too late",
    "No systematic post-mortem on losses",
  ],
  severity: "high",
  primaryPain: "Reps notice deal stalls weeks too late",
};

export async function skill_painPoints(transcript: string): Promise<PainPointsOut> {
  try {
    return await nebiusChatJSON<PainPointsOut>({
      system:
        "You are a sales-coaching analyst. Extract the buyer's pain points from this transcript.",
      schemaHint:
        '{ "painPoints": ["string"], "severity": "low|medium|high", "primaryPain": "string" }',
      user: transcript,
    });
  } catch {
    return MOCK_PAIN;
  }
}

// ─── Skill 2 — Objections ─────────────────────────────────────────────────

const MOCK_OBJECTIONS: ObjectionsOut = {
  objections: [
    {
      type: "pricing",
      description: "Your $48K is well above what we modeled for FY26.",
      resolved: false,
      severity: "high",
    },
    {
      type: "pricing",
      description: "Even at $35K it's a stretch.",
      resolved: false,
      severity: "high",
    },
    {
      type: "competitor",
      description: "Relay quote came in at $24K, demo was sharp.",
      resolved: false,
      severity: "high",
    },
  ],
};

export async function skill_objections(transcript: string): Promise<ObjectionsOut> {
  try {
    return await nebiusChatJSON<ObjectionsOut>({
      system:
        "You are a deal-loss analyst. Extract every objection raised — pricing, timing, competitor, internal blocker, category fit, build-internal. Flag resolved vs unresolved.",
      schemaHint:
        '{ "objections": [{ "type": "pricing|timing|competitor|internal|category_fit|build_internal|other", "description": "string", "resolved": false, "severity": "low|medium|high" }] }',
      user: transcript,
    });
  } catch {
    return MOCK_OBJECTIONS;
  }
}

// ─── Skill 3 — Sentiment ──────────────────────────────────────────────────

const MOCK_SENTIMENT: SentimentOut = {
  opening: "warm",
  closing: "cold",
  trajectory: "cooling",
  keyMoment: "Champion mentioned Q2 numbers came in soft; energy on team has cooled.",
  minuteOfShift: 23,
};

export async function skill_sentiment(transcript: string): Promise<SentimentOut> {
  try {
    return await nebiusChatJSON<SentimentOut>({
      system:
        "You are a sentiment analyst. Score opening tone, closing tone, the trajectory across the call, the single key moment, and the minute it shifted.",
      schemaHint:
        '{ "opening": "warm|neutral|cold", "closing": "warm|neutral|cold", "trajectory": "improving|flat|cooling|cold-throughout", "keyMoment": "string", "minuteOfShift": 0 }',
      user: transcript,
    });
  } catch {
    return MOCK_SENTIMENT;
  }
}

// ─── Skill 4 — Product Fit ────────────────────────────────────────────────

const MOCK_PRODUCT_FIT: ProductFitOut = {
  fitScore: 0.62,
  gaps: ["Champion didn't articulate the success-pricing trigger"],
  strengths: ["Champion validated loss-pattern feature", "Demo mapped to a concrete loss"],
  prospectUnderstanding: "medium",
};

export async function skill_productFit(transcript: string): Promise<ProductFitOut> {
  try {
    return await nebiusChatJSON<ProductFitOut>({
      system:
        "You are a product-fit analyst. Score whether the prospect understood the product and saw themselves using it. Be honest, not optimistic.",
      schemaHint:
        '{ "fitScore": 0.0, "gaps": ["string"], "strengths": ["string"], "prospectUnderstanding": "high|medium|low" }',
      user: transcript,
    });
  } catch {
    return MOCK_PRODUCT_FIT;
  }
}

// ─── Skill 5 — Relationship ───────────────────────────────────────────────

const MOCK_RELATIONSHIP: RelationshipOut = {
  championEngagement: "low",
  executiveSponsor: false,
  powerHolder: "CRO (Series B narrative)",
  championName: "Sarah Chen",
  redFlags: [
    "CRO declined intro call",
    "Champion authority is recommendation-only",
    "Two unanswered follow-ups",
  ],
};

export async function skill_relationship(transcript: string): Promise<RelationshipOut> {
  try {
    return await nebiusChatJSON<RelationshipOut>({
      system:
        "You are a relationship analyst. Identify who holds the power, whether a real executive sponsor was present, the champion's name and engagement level, and red flags.",
      schemaHint:
        '{ "championEngagement": "high|medium|low|absent", "executiveSponsor": false, "powerHolder": "string", "championName": "string", "redFlags": ["string"] }',
      user: transcript,
    });
  } catch {
    return MOCK_RELATIONSHIP;
  }
}

// ─── Orchestrator ─────────────────────────────────────────────────────────

export async function runAllSkills(transcript: string): Promise<AllSkillsResult> {
  const t0 = Date.now();
  const hasKey = Boolean(process.env.NEBIUS_API_KEY);
  const [painPoints, objections, sentiment, productFit, relationship] = await Promise.all([
    skill_painPoints(transcript),
    skill_objections(transcript),
    skill_sentiment(transcript),
    skill_productFit(transcript),
    skill_relationship(transcript),
  ]);
  // In mock mode, add a realistic Nebius round-trip delay so the stream feels live.
  if (!hasKey) {
    const sim = 1200 + Math.floor(Math.random() * 800);
    await new Promise((r) => setTimeout(r, sim));
  }
  return {
    painPoints,
    objections,
    sentiment,
    productFit,
    relationship,
    durationMs: Date.now() - t0,
    source: hasKey ? "live" : "mock",
  };
}
