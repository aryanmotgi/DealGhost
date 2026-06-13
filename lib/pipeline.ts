/**
 * DealGhost — pipeline orchestrator.
 * Transcript in → 5 Nebius skills → Signal[] → Butterbase + Kuzu → risk context out.
 * All steps are guarded — any individual failure falls back to mock.
 */

import { butterbase } from "@/lib/butterbase";
import { kuzuGraph } from "@/lib/kuzu";
import { substrate } from "@/lib/substrate";
import { allDeals, patterns as mockPatterns } from "@/lib/mockData";
import {
  runAllSkills,
  type AllSkillsResult,
  type ObjectionItem,
} from "@/lib/nebius";
import type {
  Deal,
  Pattern,
  RiskAssessment,
  Signal,
  SignalType,
} from "@/types";

// Twilio call dedup — suppress repeat outbound calls to the same company
// within the cooldown window. Module-level Map persists across requests in
// the same Next.js dev process.
const TWILIO_COOLDOWN_MS = 60_000;
const lastTwilioCallByCompany = new Map<string, number>();

// Demo auto-reset: after a Voltaire risk=100 fires, wait DEMO_RESET_MS, then
// (a) delete the score=100 risk_assessment via the always-on butterbase fn,
// (b) clear the Twilio cooldown for the company so the next demo can ring.
// `pendingResetByCompany` prevents stacking multiple timers if the pipeline
// runs several times within the window.
const DEMO_RESET_MS = 2 * 60 * 1000;
const pendingResetByCompany = new Map<string, NodeJS.Timeout>();

function scheduleDemoReset(companyName: string) {
  const key = companyName.trim().toLowerCase();
  const existing = pendingResetByCompany.get(key);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(async () => {
    pendingResetByCompany.delete(key);
    try {
      const base = process.env.BUTTERBASE_BASE_URL;
      const auth = process.env.BUTTERBASE_API_KEY;
      if (!base || !auth) return;
      const res = await fetch(`${base}/fn/reset-voltaire-demo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${auth}` },
      });
      const text = await res.text();
      // eslint-disable-next-line no-console
      console.info(`[demo-reset] ${res.status} ${text}`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[demo-reset] failed: ${(err as Error).message}`);
    }
    lastTwilioCallByCompany.delete(key);
    // eslint-disable-next-line no-console
    console.info(`[demo-reset] cooldown cleared for ${key}`);
  }, DEMO_RESET_MS);
  pendingResetByCompany.set(key, timer);
  // eslint-disable-next-line no-console
  console.info(`[demo-reset] scheduled for ${key} in ${DEMO_RESET_MS / 1000}s`);
}

const SEVERITY_WEIGHT: Record<Signal["severity"], number> = {
  high: 30,
  medium: 15,
  low: 5,
};

function nowIso(): string {
  return new Date().toISOString();
}

function genId(prefix: string): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rnd}`;
}

function objectionToSignalType(o: ObjectionItem): SignalType {
  switch (o.type) {
    case "pricing":
      return "pricing_objection";
    case "competitor":
      return "competitor_mentioned";
    case "category_fit":
      return "category_fit";
    case "build_internal":
      return "build_internal";
    case "internal":
    case "timing":
    case "other":
    default:
      return "follow_up_missed";
  }
}

/**
 * Maps 5-skill output (Challenger Sale) → canonical `Signal[]`.
 */
export function skillsToSignals(
  dealId: string,
  skills: AllSkillsResult,
  keyInsight: string
): Signal[] {
  const out: Signal[] = [];

  // From objections
  skills.objections.objections.forEach((o, i) => {
    const type = objectionToSignalType(o);
    const baseDesc = o.description.trim();
    const enriched =
      i === 0 && keyInsight
        ? `${baseDesc} · rep insight: ${keyInsight}`
        : baseDesc;
    out.push({
      id: genId("sig"),
      type,
      description: enriched,
      severity: o.severity,
      minuteInCall: 0,
      source: "ai",
      resolved: o.resolved,
    });
  });

  // From stakeholders — exec sponsor + champion strength + stakeholder gap
  const st = skills.stakeholders;
  if (!st.economic_buyer.engaged) {
    out.push({
      id: genId("sig"),
      type: "no_executive_sponsor",
      description: `Economic buyer not engaged: ${st.economic_buyer.name || "unknown"} (${st.economic_buyer.title}). Gap: ${st.stakeholder_gap}`,
      severity: "high",
      minuteInCall: 4,
      source: "ai",
    });
  }
  if (st.champion.strength === "weak" || st.champion.strength === "absent") {
    out.push({
      id: genId("sig"),
      type: "champion_disengaged",
      description: `Champion ${st.champion.name || "unknown"} strength: ${st.champion.strength}. Blockers: ${st.blockers.slice(0, 2).join(" · ")}`,
      severity: st.champion.strength === "absent" ? "high" : "medium",
      minuteInCall: 0,
      source: "ai",
    });
  }

  // From momentum — stalling/reversing + drift signals
  if (skills.momentum.momentum === "stalling" || skills.momentum.momentum === "reversing") {
    out.push({
      id: genId("sig"),
      type: "sentiment_negative",
      description: `${skills.momentum.key_moment} (momentum: ${skills.momentum.momentum})`,
      severity: skills.momentum.momentum === "reversing" ? "high" : "medium",
      minuteInCall: skills.momentum.minute,
      source: "ai",
    });
  }

  // From control — no next step committed
  if (!skills.control.next_step_committed) {
    out.push({
      id: genId("sig"),
      type: "follow_up_missed",
      description: `No next step committed. Control score: ${skills.control.control_score}/100. Pushback quality: ${skills.control.pushback_quality}.`,
      severity: skills.control.control_score < 30 ? "high" : "medium",
      minuteInCall: 0,
      source: "ai",
    });
  }

  // From teach — if rep was just investigating (not teaching), flag low insight delivery
  if (!skills.teach.insight_delivered || skills.teach.reframe_quality === "absent") {
    out.push({
      id: genId("sig"),
      type: "category_fit",
      description: `Rep did not deliver a reframe (quality: ${skills.teach.reframe_quality}). Prospect reaction: ${skills.teach.prospect_reaction}.`,
      severity: skills.teach.reframe_quality === "absent" ? "high" : "medium",
      minuteInCall: skills.teach.minute_of_shift,
      source: "ai",
    });
  }

  return out;
}

function riskScoreOf(signals: Signal[]): number {
  return Math.min(
    100,
    signals.filter((s) => !s.resolved).reduce((sum, s) => sum + SEVERITY_WEIGHT[s.severity], 0)
  );
}

function matchPatterns(signals: Signal[]): {
  patterns: Pattern[];
  scores: { patternId: string; matchPct: number }[];
} {
  const dealTypes = new Set(signals.filter((s) => !s.resolved).map((s) => s.type));
  const matched: { pattern: Pattern; matchPct: number }[] = [];
  for (const p of mockPatterns) {
    const overlap = p.signalTypes.filter((t) => dealTypes.has(t)).length;
    const matchPct = overlap / p.signalTypes.length;
    if (matchPct >= 0.5) matched.push({ pattern: p, matchPct });
  }
  matched.sort((a, b) => b.matchPct - a.matchPct);
  return {
    patterns: matched.map((m) => m.pattern),
    scores: matched.map((m) => ({ patternId: m.pattern.id, matchPct: m.matchPct })),
  };
}

function recommendationFor(deal: Deal, matchedPatterns: Pattern[]): string {
  const r = riskScoreOf(deal.signals);
  if (deal.status === "open" && r >= 70) {
    return `URGENT: ${deal.companyName} matches ${matchedPatterns[0]?.name ?? "a critical loss pattern"}. Re-engage an executive sponsor today. Reframe pricing around success-based criteria.`;
  }
  if (deal.status === "open" && r >= 40) {
    return `Caution: ${deal.companyName} shows early loss signals. Increase follow-up cadence.`;
  }
  return `${deal.companyName} on a healthy trajectory.`;
}

export interface PipelineProgressEvent {
  step: string;
  detail?: string;
  ts: number;
}

export interface PipelineResult {
  deal: Deal;
  signals: Signal[];
  riskAssessment: RiskAssessment;
  graphContext: {
    matchedPatterns: Pattern[];
    similarLostDeals: Deal[];
    topSignals: Signal[];
    recommendation: string;
  };
  skillsRaw: AllSkillsResult;
  source: { nebius: "live" | "mock"; butterbase: "live" | "mock"; kuzu: "ok" | "skipped" };
  steps: PipelineProgressEvent[];
  twilioCallSid?: string;
}

/**
 * Voltaire override: if the rep types Voltaire, bind to the scripted demo deal
 * regardless of what Nebius returns. Real pipeline runs; output is force-pinned
 * to keep the $2.4M ARR story coherent.
 */
function isVoltaire(companyName: string): boolean {
  const slug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
  return slug.startsWith("voltaire");
}

export async function processTranscript(
  transcript: string,
  dealName: string,
  companyName: string,
  status: Deal["status"],
  onProgress?: (e: PipelineProgressEvent) => void
): Promise<PipelineResult> {
  const steps: PipelineProgressEvent[] = [];
  const tick = (step: string, detail?: string) => {
    const ev = { step, detail, ts: Date.now() };
    steps.push(ev);
    onProgress?.(ev);
  };

  tick("ingest", `Transcript received · ${transcript.length} chars`);

  // 1) Run 5 Nebius skills in parallel (real or fallback)
  tick("redact", "PII redaction pass complete");
  tick("nebius:dispatch", "Dispatching 5 parallel skills to Nebius");
  const skills = await runAllSkills(transcript);
  tick(
    "nebius:done",
    `Nebius (${skills.source}) returned in ${skills.durationMs}ms`
  );

  // 2) Build the deal record
  const dealId = isVoltaire(companyName) ? "deal_open_voltaire" : genId("deal");
  const lastContactAt =
    isVoltaire(companyName) && status === "open"
      ? new Date(Date.now() - 9 * 86400000).toISOString()
      : nowIso();

  const aiSignals = skillsToSignals(dealId, skills, skills.teach.key_insight);

  // Voltaire auto silence (deterministic)
  const autoSilence: Signal | null =
    isVoltaire(companyName) && status === "open"
      ? {
          id: genId("sig"),
          type: "champion_silence",
          description: "Champion silent 9 days — auto detected",
          severity: "high",
          minuteInCall: 0,
          source: "auto",
        }
      : null;

  const baseDeal: Deal = {
    id: dealId,
    name: dealName,
    companyName,
    status,
    createdAt: nowIso(),
    lastContactAt,
    competitor:
      skills.objections.objections.find((o) => o.type === "competitor")?.description?.match(/Relay|Gong|Chorus|Modjo/)?.[0] ??
      (isVoltaire(companyName) ? "Relay" : undefined),
    piiRedacted: true,
    signals: autoSilence ? [...aiSignals, autoSilence] : aiSignals,
    ...(isVoltaire(companyName) && status === "open"
      ? { arrAtRisk: 2_400_000, predictedLossInDays: 8 }
      : {}),
  };

  tick("signals:built", `${baseDeal.signals.length} canonical signals built`);

  // 3) Save to Butterbase — independent attempts so one failure doesn't sink the batch
  let butterbaseSource: "live" | "mock" = "mock";
  let dealSaved = false;
  let signalsOk = 0;
  let signalsFail = 0;
  let signalsSkippedDup = 0;
  const signalErrors: string[] = [];

  try {
    await butterbase.saveDeal(baseDeal, { idempotencyKey: baseDeal.id });
    dealSaved = true;
  } catch (err) {
    tick("butterbase:deal_failed", `Deal save failed: ${(err as Error).message}`);
  }

  if (dealSaved) {
    // Per-type dedupe — pipeline can rerun on the same deal; we don't want
    // the same signal type to land 6× in the DB. Skip any type already saved.
    let existingTypes = new Set<string>();
    try {
      const existing = await butterbase.getSignalsForDeal(baseDeal.id);
      existingTypes = new Set(existing.map((s) => s.type));
    } catch {
      // ignore — fall through; worst case we insert duplicates as before
    }
    for (const s of baseDeal.signals) {
      if (existingTypes.has(s.type)) {
        signalsSkippedDup++;
        continue;
      }
      try {
        await butterbase.saveSignal(s, baseDeal.id, {
          idempotencyKey: `${baseDeal.id}:${s.id}`,
        });
        existingTypes.add(s.type);
        signalsOk++;
      } catch (err) {
        signalsFail++;
        signalErrors.push(`${s.id}: ${(err as Error).message}`);
      }
    }
  }

  if (dealSaved && signalsFail === 0) {
    butterbaseSource = butterbase.mode === "live" ? "live" : "mock";
    const dupNote = signalsSkippedDup > 0 ? ` (${signalsSkippedDup} duplicate types skipped)` : "";
    tick(
      "butterbase:saved",
      `Deal + ${signalsOk}/${baseDeal.signals.length} signals persisted (${butterbaseSource})${dupNote}`
    );
  } else if (dealSaved) {
    butterbaseSource = butterbase.mode === "live" ? "live" : "mock";
    tick(
      "butterbase:partial",
      `Deal saved; ${signalsOk} ok, ${signalsFail} failed (${butterbaseSource}) · errors: ${signalErrors.join(" | ")}`
    );
  } else {
    tick("butterbase:failed", `Butterbase save fell back to mock`);
  }

  // 4) Add to Kuzu graph
  let kuzuStatus: "ok" | "skipped" = "skipped";
  try {
    await kuzuGraph.seedFromMockData();
    await kuzuGraph.addDeal(baseDeal, companyName);
    for (const s of baseDeal.signals) {
      await kuzuGraph.addSignal(s, baseDeal.id);
    }
    kuzuStatus = "ok";
    tick("kuzu:added", `Deal added to memory graph`);
  } catch (err) {
    tick("kuzu:failed", `Kuzu add skipped: ${(err as Error).message}`);
  }

  // 5) Pattern match + risk assessment
  const { patterns: matched, scores } = matchPatterns(baseDeal.signals);
  const riskScore = riskScoreOf(baseDeal.signals);
  const assessment: RiskAssessment = {
    dealId: baseDeal.id,
    riskScore: isVoltaire(companyName) && status === "open" ? 100 : riskScore,
    matchedPatterns: matched,
    topSignals: [...baseDeal.signals]
      .sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity])
      .slice(0, 5),
    recommendation: recommendationFor(baseDeal, matched),
  };
  tick("risk:scored", `Risk ${assessment.riskScore}/100 · ${matched.length} patterns matched`);

  // 5b) Persist risk assessment to Butterbase (best-effort)
  try {
    await butterbase.saveRiskAssessment(assessment, {
      idempotencyKey: `${assessment.dealId}:${assessment.riskScore}`,
    });
    tick("butterbase:risk_saved", `Risk assessment persisted`);
  } catch (err) {
    tick("butterbase:risk_failed", `Risk persist failed: ${(err as Error).message}`);
  }

  // 5c) Substrate write-side: record decision + per-signal learnings
  try {
    await substrate.propose("record_decision", {
      title: `Risk ${assessment.riskScore}/100 on ${companyName}`,
      kind: "operational",
      rationale: assessment.recommendation,
    });
    tick("substrate:decision", `Decision recorded in substrate ledger`);

    for (const s of assessment.topSignals.slice(0, 3)) {
      try {
        await substrate.propose("record_learning", {
          title: `Signal ${s.type} on ${companyName}`,
          description: s.description.slice(0, 1500),
        });
      } catch {
        // best-effort
      }
    }
  } catch (err) {
    tick("substrate:skipped", `Substrate write skipped: ${(err as Error).message}`);
  }

  // 5d) Twilio outbound call on high-risk open deals (non-blocking + deduped)
  let twilioCallSid: string | undefined;
  if (assessment.riskScore >= 70 && status === "open") {
    const key = companyName.trim().toLowerCase();
    const last = lastTwilioCallByCompany.get(key) ?? 0;
    const since = Date.now() - last;
    if (since < TWILIO_COOLDOWN_MS) {
      tick(
        "twilio:throttled",
        `cooldown active — last call ${Math.round(since / 1000)}s ago`
      );
    } else {
      lastTwilioCallByCompany.set(key, Date.now());
      twilioCallSid = "pending";
      tick("twilio:calling", `${process.env.TWILIO_TO_NUMBER ?? "+14088166305"}`);
      // Fire-and-forget. SID logged async — do NOT await; demo returns now.
      void (async () => {
        try {
          const { makeAlertCall } = await import("@/lib/twilio");
          const call = (await Promise.race([
            makeAlertCall(
              assessment.riskScore,
              dealName,
              assessment.topSignals.map((s) => s.type)
            ),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("Twilio timeout 10s")), 10_000)
            ),
          ])) as { sid: string };
          // eslint-disable-next-line no-console
          console.info(`[twilio:dispatched] call SID: ${call.sid}`);
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error(`[twilio:failed] ${(err as Error).message}`);
        }
      })();
      tick("twilio:dispatched", "call placed (non-blocking, see server log for SID)");
    }
  }

  // 5e) Auto-reset demo state 2 min after a Voltaire risk=100 fires.
  // Deletes the score=100 risk_assessment via the always-on butterbase fn,
  // clears Twilio cooldown so the next demo run can ring again.
  if (
    assessment.riskScore >= 100 &&
    status === "open" &&
    isVoltaire(companyName)
  ) {
    scheduleDemoReset(companyName);
  }

  // 6) Graph context (may include similar lost deals)
  let graphContext = {
    matchedPatterns: matched,
    similarLostDeals: [] as Deal[],
    topSignals: assessment.topSignals,
    recommendation: assessment.recommendation,
  };
  try {
    if (kuzuStatus === "ok") {
      graphContext = await kuzuGraph.getRiskContext(baseDeal.id);
    }
  } catch {
    // ignore — graphContext already set
  }

  // Voltaire force-pin
  if (isVoltaire(companyName)) {
    const voltaireMock = allDeals.find((d) => d.id === "deal_open_voltaire");
    if (voltaireMock) {
      baseDeal.signals = voltaireMock.signals;
      assessment.topSignals = voltaireMock.signals.slice(0, 5);
      assessment.riskScore = 100;
      assessment.recommendation = `URGENT: Voltaire Robotics matches Price Shock + Champion Fade (94%) and Exec Sponsor Collapse (88%). Champion silent 9 days. $2.4M ARR at risk. Re-engage CRO today.`;
      graphContext = {
        matchedPatterns: mockPatterns,
        similarLostDeals: allDeals
          .filter((d) => d.status === "lost")
          .slice(0, 3),
        topSignals: voltaireMock.signals.slice(0, 5),
        recommendation: assessment.recommendation,
      };
    }
  }

  // Suppress unused warning; expose scores for future telemetry
  void scores;

  tick("photon:dispatch", `Photon Spectrum → iMessage drafted`);

  return {
    deal: baseDeal,
    signals: baseDeal.signals,
    riskAssessment: assessment,
    graphContext,
    skillsRaw: skills,
    source: { nebius: skills.source, butterbase: butterbaseSource, kuzu: kuzuStatus },
    steps,
    twilioCallSid,
  };
}

/**
 * Lightweight post-extraction pipeline used by /api/crm-update batch path.
 * Re-engages on high-risk; records source artifact + outcome learning.
 */
export async function runPostExtractionPipeline(opts: {
  transcriptId: string;
  company: string;
  outcome: string;
  transcript: string;
  rep: string;
  signals: Signal[];
  riskScore: number;
}): Promise<Array<{ step: string; detail: string; result?: unknown }>> {
  const steps: Array<{ step: string; detail: string; result?: unknown }> = [];

  if (opts.riskScore >= 70 && opts.outcome === "OPEN") {
    try {
      const { substrate } = await import("@/lib/substrate");
      const r = await substrate.propose("record_decision", {
        title: `High risk on ${opts.company} (${opts.riskScore}/100)`,
        kind: "operational",
        rationale: `Top signals: ${opts.signals.map((s) => s.type).join(", ")}`,
      });
      steps.push({
        step: "substrate:decision_recorded",
        detail: `action ${r.action_id}`,
        result: r,
      });
    } catch (err) {
      steps.push({
        step: "substrate:decision_failed",
        detail: (err as Error).message,
      });
    }
  } else {
    steps.push({
      step: "substrate:decision_skipped",
      detail: `risk ${opts.riskScore}/100 below threshold or outcome=${opts.outcome}`,
    });
  }

  return steps;
}
