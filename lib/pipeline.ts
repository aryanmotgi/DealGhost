import {
  upsertEntity,
  upsertSourceArtifact,
  recordLearning,
  proposeReEngagement,
} from "./butterbase";
import type { Signal } from "@/types";

export interface PipelineInput {
  transcriptId: string;
  company: string;
  outcome: string;
  transcript: string;
  rep?: string;
  signals: Signal[];
  riskScore: number;
}

export interface PipelineStepResult {
  step: string;
  status: "fulfilled" | "rejected";
  actionId?: string;
  error?: string;
}

export async function runPostExtractionPipeline(
  input: PipelineInput
): Promise<PipelineStepResult[]> {
  const { transcriptId, company, outcome, transcript, rep, signals, riskScore } = input;

  const steps: Array<{ name: string; fn: () => Promise<string> }> = [
    {
      name: "upsert_company",
      fn: () => upsertEntity("company", { name: company, tags: [`outcome:${outcome.toLowerCase()}`] }),
    },
    ...(rep
      ? [{ name: "upsert_rep", fn: () => upsertEntity("person", { name: rep, role: "sales_rep" }) }]
      : []),
    {
      name: "store_artifact",
      fn: () => upsertSourceArtifact(transcript, `${company} — Call Transcript`, transcriptId),
    },
    ...(signals.length > 0
      ? [
          {
            name: "record_learning",
            fn: () => {
              const summary = signals
                .map((s) => `${s.type} (${s.severity}): ${s.description}`)
                .join("; ");
              return recordLearning(
                `Deal signals for ${company} [${outcome}]: ${summary}`,
                transcriptId
              );
            },
          },
        ]
      : []),
    ...(riskScore > 70
      ? [
          {
            name: "propose_reengagement",
            fn: () => {
              const highSigs = signals
                .filter((s) => s.severity === "high")
                .map((s) => s.type)
                .join(", ");
              return proposeReEngagement(
                company,
                rep ?? "sales rep",
                `Risk score ${riskScore}/100. High severity signals: ${highSigs || "none"}`
              ).then((r) => r.action_id);
            },
          },
        ]
      : []),
  ];

  const settled = await Promise.allSettled(steps.map((s) => s.fn()));

  return settled.map((r, i) => ({
    step: steps[i].name,
    status: r.status,
    actionId: r.status === "fulfilled" ? r.value : undefined,
    error: r.status === "rejected" ? String((r as PromiseRejectedResult).reason) : undefined,
  }));
}
