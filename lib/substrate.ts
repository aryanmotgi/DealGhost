import "server-only";

const BASE = "https://api.butterbase.ai/v1/me/substrate";

function key() {
  const k = process.env.BUTTERBASE_API_KEY;
  if (!k) throw new Error("BUTTERBASE_API_KEY missing");
  return k;
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key()}`,
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Substrate ${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return (await res.json()) as T;
}

export interface SubstrateAction {
  id: string;
  capability: string;
  status: "proposed" | "approved" | "rejected" | "executed" | "reverted";
  proposed_at: string;
  decided_at?: string | null;
  executed_at?: string | null;
  verdict?: string;
  requires_approval_reason?: string | null;
  payload: Record<string, unknown>;
  result?: Record<string, unknown> | null;
  proposed_by_kind?: string;
  source_app_id?: string | null;
  trigger_context?: Record<string, unknown> | null;
}

export const substrate = {
  async listActions(
    opts: { limit?: number; status?: string } = {}
  ): Promise<SubstrateAction[]> {
    const params = new URLSearchParams();
    params.set("limit", String(opts.limit ?? 25));
    if (opts.status) params.set("status", opts.status);
    const out = await req<{ actions: SubstrateAction[] }>(
      `/actions?${params.toString()}`
    );
    return out.actions;
  },

  async propose(
    capability: string,
    payload: Record<string, unknown>,
    opts: { dangerously_skip_approval?: boolean; idempotency_key?: string } = {}
  ): Promise<{ action_id: string; verdict: unknown; requires_approval: boolean }> {
    return req<{
      action_id: string;
      verdict: unknown;
      requires_approval: boolean;
    }>(`/actions/propose`, {
      method: "POST",
      body: JSON.stringify({ capability, payload, ...opts }),
    });
  },

  async approve(actionId: string): Promise<void> {
    await req<void>(`/actions/${encodeURIComponent(actionId)}/approve`, {
      method: "POST",
    });
  },

  async reject(actionId: string, reason: string): Promise<void> {
    await req<void>(`/actions/${encodeURIComponent(actionId)}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
};
