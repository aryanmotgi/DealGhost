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
