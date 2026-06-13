const BASE = "https://api.evermind.ai/api/v1";

function key() {
  return process.env.EVEROS_API_KEY ?? "";
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function everPost<T>(endpoint: string, body: object): Promise<T> {
  const res = await fetch(`${BASE}${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`EverOS ${endpoint}: ${JSON.stringify(json)}`);
  return json as T;
}

// Save a sales call as group memory — company = group, rep + contact = senders.
// Sends two messages: (1) structured company profile facts, (2) raw transcript.
// EverOS extracts episodic memory from the transcript and builds explicit_info
// facts from the profile, so Nebius gets clean structured context on every match query.
export async function saveDealMemory(input: {
  transcriptId: string;
  transcriptBody: string;
  company: string;
  rep: string;
  contact: string;
  contactTitle: string;
  outcome: string;
  riskScore: number;
  date: string;
  competitor?: string;
  useCase?: string;
  topSignals?: string[];
  arrAtRisk?: number;
}): Promise<{ task_id?: string }> {
  const groupId = slug(input.company);
  const repId = slug(input.rep);
  const ts = new Date(input.date).getTime() || Date.now();

  const profileFacts = [
    `Company: ${input.company}`,
    `Key contact: ${input.contact} (${input.contactTitle})`,
    `Rep: ${input.rep}`,
    `Call date: ${input.date}`,
    `Deal outcome: ${input.outcome}`,
    `Risk score: ${input.riskScore}/100`,
    input.competitor ? `Primary competitor: ${input.competitor}` : null,
    input.useCase ? `Use case: ${input.useCase}` : null,
    input.arrAtRisk ? `ARR at risk: $${(input.arrAtRisk / 1000).toFixed(0)}K` : null,
    input.topSignals?.length ? `Top churn signals: ${input.topSignals.join(", ")}` : null,
  ].filter(Boolean).join("\n");

  const r = await everPost<{ data: { task_id?: string } }>("/memories/group", {
    group_id: groupId,
    group_meta: {
      company: input.company,
      latest_outcome: input.outcome,
      latest_risk_score: input.riskScore,
    },
    messages: [
      {
        role: "user",
        sender_id: "dealghost-system",
        sender_name: "DealGhost AI",
        timestamp: ts - 1000,
        content: `[Company Profile — ${input.company}]\n${profileFacts}`,
      },
      {
        role: "user",
        sender_id: repId,
        sender_name: input.rep,
        timestamp: ts,
        content: `[Sales call transcript — ${input.company} — ${input.outcome}]\n\n${input.transcriptBody}`,
      },
    ],
    async_mode: true,
  });

  // Flush so episodes are immediately queryable (no waiting for EverOS background extractor)
  await fetch(`${BASE}/memories/group/flush`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ group_id: groupId }),
  }).catch(() => {});

  return { task_id: r.data?.task_id };
}

// Save AI skill extractions as agent memory — builds Cases and Skills over time.
export async function saveAgentActions(input: {
  transcriptId: string;
  company: string;
  skillResults: Array<{ skill: string; output: object }>;
}): Promise<{ task_id?: string }> {
  const r = await everPost<{ data: { task_id?: string } }>("/memories/agent", {
    user_id: "dealghost-agent",
    session_id: input.transcriptId,
    messages: [
      {
        role: "user",
        timestamp: Date.now(),
        content: `Extract sales intelligence from ${input.company} call transcript`,
      },
      {
        role: "assistant",
        timestamp: Date.now() + 100,
        content: null,
        tool_calls: input.skillResults.map((s, i) => ({
          id: `call_${i}`,
          type: "function",
          function: {
            name: s.skill,
            arguments: JSON.stringify(s.output),
          },
        })),
      },
    ],
    async_mode: true,
  });

  return { task_id: r.data?.task_id };
}

export interface EverosMemory {
  episodes: Array<{ summary: string; episode: string; timestamp: number }>;
  profiles: Array<{ profile_data: { explicit_info: string[]; implicit_traits: string[] } }>;
}

// Search EverOS for company-specific episodic memory and profile.
// Pass company to scope to one company, or omit to search across all deals.
export async function searchDealMemory(
  query: string,
  company?: string
): Promise<EverosMemory> {
  const filters: Record<string, string> = company ? { group_id: slug(company) } : {};

  const r = await everPost<{
    data: {
      episodes?: Array<{ summary: string; episode: string; timestamp: number }>;
      profiles?: Array<{ profile_data: { explicit_info: string[]; implicit_traits: string[] } }>;
    };
  }>("/memories/search", {
    query,
    filters,
    method: "hybrid",
    memory_types: ["episodic_memory", "profile"],
    top_k: 5,
  });

  return {
    episodes: r.data?.episodes ?? [],
    profiles: r.data?.profiles ?? [],
  };
}
