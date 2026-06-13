const BASE = "https://api.butterbase.ai";

function key() {
  return process.env.BUTTERBASE_SUBSTRATE_KEY ?? process.env.BUTTERBASE_API_KEY ?? "";
}

async function sub(method: string, path: string, body?: object) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Substrate error ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

export async function proposeAction(
  capability: string,
  payload: object
): Promise<{ action_id: string; verdict: object; requires_approval: boolean; result?: object }> {
  return sub("POST", "/v1/me/substrate/actions/propose", { capability, payload });
}

export async function recordDecision(
  title: string,
  rationale: string,
  dealId?: string
): Promise<string> {
  const r = await proposeAction("record_decision", {
    title,
    rationale,
    kind: "strategic",
    ...(dealId ? { tags: [`deal:${dealId}`] } : {}),
  });
  return r.action_id;
}

export async function recordLearning(content: string, dealId: string): Promise<string> {
  const r = await proposeAction("record_learning", {
    title: `Signal learning — ${dealId}`,
    description: content,
    tags: [`deal:${dealId}`],
  });
  return r.action_id;
}

export async function upsertSourceArtifact(
  transcript: string,
  dealName: string,
  externalId: string
): Promise<string> {
  const r = await proposeAction("upsert_source_artifact", {
    kind: "call_transcript",
    title: dealName,
    content: transcript,
    external_id: externalId,
  });
  return r.action_id;
}

export async function upsertEntity(
  type: "person" | "company" | "deal",
  data: object
): Promise<string> {
  const r = await proposeAction("upsert_entity", { type, ...data });
  return r.action_id;
}

export async function searchSubstrateMemory(query: string): Promise<object[]> {
  const r = await sub("GET", `/v1/me/substrate/memory/search?q=${encodeURIComponent(query)}`);
  return r.results ?? [];
}

export async function proposeReEngagement(
  dealName: string,
  repName: string,
  reason: string
): Promise<{ action_id: string; verdict: object; requires_approval: boolean }> {
  return proposeAction("record_commitment", {
    title: `Re-engage champion at ${dealName}`,
    description: reason,
    status: "proposed",
    tags: [`rep:${repName}`, `deal:${dealName}`],
  });
}

export async function listActions(limit = 50): Promise<{ actions: object[]; next?: string }> {
  return sub("GET", `/v1/me/substrate/actions?limit=${limit}`);
}

// ── Sale Memory ────────────────────────────────────────────────────────────────
// Saves a complete post-call memory to substrate: artifact, entities, decision,
// and per-skill learnings. Call this after skills have run on a transcript.

export interface SaleMemoryInput {
  transcriptId: string;
  transcriptBody: string;
  company: string;
  rep: string;
  contact: string;
  contactTitle: string;
  outcome: "WON" | "LOST" | "OPEN";
  riskScore: number;
  skillOutputs: Record<string, object>;  // skill name → extracted JSON
  topSignals: string[];                  // e.g. ["pricing_objection (high)", "champion_silence (high)"]
  recommendation: string;
}

export async function saveSaleMemory(input: SaleMemoryInput): Promise<string[]> {
  const {
    transcriptId, transcriptBody, company, rep, contact,
    contactTitle, outcome, riskScore, skillOutputs, topSignals, recommendation,
  } = input;

  const tags = [`deal:${transcriptId}`, `company:${company}`, `rep:${rep}`, `outcome:${outcome.toLowerCase()}`];

  const tasks: Array<() => Promise<string>> = [

    // 1. Store full transcript as a durable source artifact
    () => upsertSourceArtifact(
      transcriptBody,
      `${company} — Sales Call`,
      transcriptId
    ),

    // 2. Upsert company entity
    () => upsertEntity("company", {
      name: company,
      tags: [`outcome:${outcome.toLowerCase()}`, `risk:${riskScore}`],
    }),

    // 3. Upsert rep as a person entity
    () => upsertEntity("person", {
      name: rep,
      role: "sales_rep",
      tags: [`rep`],
    }),

    // 4. Upsert contact as a person entity
    () => upsertEntity("person", {
      name: contact,
      role: contactTitle,
      tags: [`prospect`, `company:${company}`],
    }),

    // 5. Record a decision if deal is closed (won or lost)
    ...(outcome !== "OPEN" ? [() => proposeAction("record_decision", {
      title: `Deal ${outcome}: ${company}`,
      rationale: `${company} deal closed ${outcome}. Risk score was ${riskScore}/100. Top signals: ${topSignals.join(", ") || "none"}. ${recommendation}`,
      kind: outcome === "WON" ? "strategic" : "operational",
      tags,
    }).then(r => r.action_id)] : []),

    // 6. Record a learning from sentiment skill
    ...(skillOutputs.sentiment ? [() => proposeAction("record_learning", {
      title: `Sentiment — ${company} call`,
      description: `Prospect sentiment: ${JSON.stringify(skillOutputs.sentiment)}. Company: ${company}. Outcome: ${outcome}.`,
      tags,
    }).then(r => r.action_id)] : []),

    // 7. Record a learning from pain points skill
    ...(skillOutputs.pain_points ? [() => proposeAction("record_learning", {
      title: `Pain points — ${company}`,
      description: `Key pain points identified: ${JSON.stringify(skillOutputs.pain_points)}`,
      tags,
    }).then(r => r.action_id)] : []),

    // 8. Record a learning from objections skill
    ...(skillOutputs.objections ? [() => proposeAction("record_learning", {
      title: `Objections — ${company}`,
      description: `Objections raised: ${JSON.stringify(skillOutputs.objections)}`,
      tags,
    }).then(r => r.action_id)] : []),

    // 9. Record a learning from competitor intel
    ...(skillOutputs.competitor ? [() => proposeAction("record_learning", {
      title: `Competitor intel — ${company}`,
      description: `Competitor intelligence from call: ${JSON.stringify(skillOutputs.competitor)}`,
      tags,
    }).then(r => r.action_id)] : []),

    // 10. Record overall deal learning (churn signals + recommendation)
    () => proposeAction("record_learning", {
      title: `Deal outcome learning — ${company} (${outcome})`,
      description: `Risk score ${riskScore}/100. Signals: ${topSignals.join(", ") || "none"}. Recommendation: ${recommendation}`,
      tags,
    }).then(r => r.action_id),
  ];

  const settled = await Promise.allSettled(tasks.map(fn => fn()));
  return settled
    .filter((r): r is PromiseFulfilledResult<string> => r.status === "fulfilled")
    .map(r => r.value);
}
