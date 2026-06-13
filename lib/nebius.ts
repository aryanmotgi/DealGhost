/**
 * DealGhost — Nebius extraction layer.
 *
 * 5 skills based on The Challenger Sale (Teach / Tailor / Take Control),
 * run in parallel via Promise.all + server-side n=3 sampling for the match route.
 * Each skill returns a deterministic mock if Nebius is unavailable.
 *
 * Endpoint: https://api.studio.nebius.com/v1/ (OpenAI-compatible, vLLM backend)
 * Default model: meta-llama/Meta-Llama-3.1-70B-Instruct
 */

const NEBIUS_BASE_URL = "https://api.studio.nebius.com/v1";
const DEFAULT_MODEL = "meta-llama/Meta-Llama-3.1-70B-Instruct";

// ─── Skill types (Challenger Sale framework) ──────────────────────────────

// TEACH — Did the rep offer a unique perspective that reframed the problem?
export interface ChallengerTeachOut {
  insight_delivered: boolean;
  reframe_quality: "strong" | "weak" | "absent";
  prospect_reaction: "receptive" | "neutral" | "resistant";
  investigating_mode: boolean;   // true = rep asked open-ended Qs instead of teaching
  key_insight: string;           // the insight delivered, or dominant pain surfaced
  minute_of_shift: number;
}

// TAILOR — Who are the stakeholders and is consensus being built?
export interface StakeholderConsensusOut {
  economic_buyer: { name: string; title: string; engaged: boolean };
  champion: { name: string; strength: "strong" | "medium" | "weak" | "absent" };
  blockers: string[];
  mobilizers: string[];
  support_level: "widespread" | "partial" | "isolated" | "none";
  stakeholder_gap: string;       // most critical missing stakeholder
}

// TAKE CONTROL — Is the rep leading the deal or following?
export interface CommercialControlOut {
  rep_controls_timeline: boolean;
  price_discussion: "rep_led" | "customer_led" | "not_discussed";
  pushback_quality: "assertive" | "accommodating" | "avoided";
  next_step_committed: boolean;
  tension_raised: boolean;
  capitulated_on_price: boolean;
  control_score: number;         // 0-100
}

// OBJECTIONS — Challenger reps are comfortable pushing back on these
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
  unresolved_count: number;
}

// MOMENTUM — Is the deal accelerating or drifting?
export interface DealMomentumOut {
  momentum: "accelerating" | "flat" | "stalling" | "reversing";
  urgency_established: boolean;
  drift_signals: string[];       // concrete signs the deal is losing energy
  predicted_days_to_close: number | null;
  key_moment: string;
  minute: number;
}

export interface AllSkillsResult {
  teach: ChallengerTeachOut;
  stakeholders: StakeholderConsensusOut;
  control: CommercialControlOut;
  objections: ObjectionsOut;
  momentum: DealMomentumOut;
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

// ─── Skill 1 — Teach (Challenger insight delivery) ───────────────────────

const MOCK_TEACH: ChallengerTeachOut = {
  insight_delivered: true,
  reframe_quality: "weak",
  prospect_reaction: "neutral",
  investigating_mode: false,
  key_insight: "Reps notice deal stalls weeks too late — no early-warning signal layer",
  minute_of_shift: 8,
};

export async function skill_teach(transcript: string): Promise<ChallengerTeachOut> {
  try {
    return await nebiusChatJSON<ChallengerTeachOut>({
      system:
        "You are a Challenger Sale coach. Assess whether the rep delivered a unique reframe or insight that disrupted the buyer's status quo. Was the rep teaching or just investigating?",
      schemaHint:
        '{ "insight_delivered": true, "reframe_quality": "strong|weak|absent", "prospect_reaction": "receptive|neutral|resistant", "investigating_mode": false, "key_insight": "string", "minute_of_shift": 0 }',
      user: transcript,
    });
  } catch {
    return MOCK_TEACH;
  }
}

// ─── Skill 2 — Stakeholders (Tailor / consensus map) ─────────────────────

const MOCK_STAKEHOLDERS: StakeholderConsensusOut = {
  economic_buyer: { name: "Unknown", title: "CRO", engaged: false },
  champion: { name: "Sarah Chen", strength: "weak" },
  blockers: ["CRO declined intro call", "Finance not looped in"],
  mobilizers: [],
  support_level: "isolated",
  stakeholder_gap: "Economic buyer (CRO) has not been engaged",
};

export async function skill_stakeholders(transcript: string): Promise<StakeholderConsensusOut> {
  try {
    return await nebiusChatJSON<StakeholderConsensusOut>({
      system:
        "You are a Challenger Sale coach focused on Tailoring. Map the buying committee: who is the economic buyer, champion, blockers, and mobilizers. Assess whether consensus is being built across the org.",
      schemaHint:
        '{ "economic_buyer": { "name": "string", "title": "string", "engaged": false }, "champion": { "name": "string", "strength": "strong|medium|weak|absent" }, "blockers": ["string"], "mobilizers": ["string"], "support_level": "widespread|partial|isolated|none", "stakeholder_gap": "string" }',
      user: transcript,
    });
  } catch {
    return MOCK_STAKEHOLDERS;
  }
}

// ─── Skill 3 — Commercial Control (Take Control) ─────────────────────────

const MOCK_CONTROL: CommercialControlOut = {
  rep_controls_timeline: false,
  price_discussion: "customer_led",
  pushback_quality: "accommodating",
  next_step_committed: false,
  tension_raised: false,
  capitulated_on_price: true,
  control_score: 22,
};

export async function skill_control(transcript: string): Promise<CommercialControlOut> {
  try {
    return await nebiusChatJSON<CommercialControlOut>({
      system:
        "You are a Challenger Sale coach focused on Taking Control. Assess whether the rep owned the sales process: did they set the timeline, raise constructive tension, handle price with confidence, and lock in a next step?",
      schemaHint:
        '{ "rep_controls_timeline": false, "price_discussion": "rep_led|customer_led|not_discussed", "pushback_quality": "assertive|accommodating|avoided", "next_step_committed": false, "tension_raised": false, "capitulated_on_price": false, "control_score": 0 }',
      user: transcript,
    });
  } catch {
    return MOCK_CONTROL;
  }
}

// ─── Skill 4 — Objections ─────────────────────────────────────────────────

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
  unresolved_count: 3,
};

export async function skill_objections(transcript: string): Promise<ObjectionsOut> {
  try {
    const raw = await nebiusChatJSON<ObjectionsOut>({
      system:
        "You are a deal-loss analyst. Extract every objection raised — pricing, timing, competitor, internal blocker, category fit, build-internal. Flag resolved vs unresolved.",
      schemaHint:
        '{ "objections": [{ "type": "pricing|timing|competitor|internal|category_fit|build_internal|other", "description": "string", "resolved": false, "severity": "low|medium|high" }], "unresolved_count": 0 }',
      user: transcript,
    });
    // Compute unresolved_count in case model omits it
    raw.unresolved_count = raw.objections.filter((o) => !o.resolved).length;
    return raw;
  } catch {
    return MOCK_OBJECTIONS;
  }
}

// ─── Skill 5 — Momentum ───────────────────────────────────────────────────

const MOCK_MOMENTUM: DealMomentumOut = {
  momentum: "stalling",
  urgency_established: false,
  drift_signals: [
    "Champion mentioned Q2 numbers came in soft",
    "No next step locked in",
    "Decision timeline pushed from Q2 to Q3",
  ],
  predicted_days_to_close: 90,
  key_moment: "Champion said 'we may need to revisit this in Q3' at minute 23",
  minute: 23,
};

export async function skill_momentum(transcript: string): Promise<DealMomentumOut> {
  try {
    return await nebiusChatJSON<DealMomentumOut>({
      system:
        "You are a deal-velocity analyst. Assess whether the deal is accelerating or drifting. Look for urgency, drift signals (delays, vague next steps, shrinking scope), and predict days to close.",
      schemaHint:
        '{ "momentum": "accelerating|flat|stalling|reversing", "urgency_established": false, "drift_signals": ["string"], "predicted_days_to_close": null, "key_moment": "string", "minute": 0 }',
      user: transcript,
    });
  } catch {
    return MOCK_MOMENTUM;
  }
}

// ─── Orchestrator ─────────────────────────────────────────────────────────

export async function runAllSkills(transcript: string): Promise<AllSkillsResult> {
  const t0 = Date.now();
  const hasKey = Boolean(nebiusKey());
  const [teach, stakeholders, control, objections, momentum] = await Promise.all([
    skill_teach(transcript),
    skill_stakeholders(transcript),
    skill_control(transcript),
    skill_objections(transcript),
    skill_momentum(transcript),
  ]);
  return {
    teach,
    stakeholders,
    control,
    objections,
    momentum,
    durationMs: Date.now() - t0,
    source: hasKey ? "live" : "mock",
  };
}
