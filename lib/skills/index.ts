/**
 * Skill aggregator. /api/crm-update calls runAllSkills(transcript, id, company, outcome)
 * and expects [{ skill, output }] rather than the AllSkillsResult shape that
 * lib/nebius.ts produces. This module bridges the two.
 */

import {
  skill_objections,
  skill_painPoints,
  skill_productFit,
  skill_relationship,
  skill_sentiment,
} from "@/lib/nebius";

export {
  skill_objections,
  skill_painPoints,
  skill_productFit,
  skill_relationship,
  skill_sentiment,
};

export interface SkillExtraction {
  skill: string;
  output: unknown;
}

export async function runAllSkills(
  transcript: string,
  _transcriptId?: string,
  _company?: string,
  _outcome?: string
): Promise<SkillExtraction[]> {
  const [pain, objections, sentiment, fit, relationship] = await Promise.all([
    skill_painPoints(transcript).catch((err) => ({ error: String(err) })),
    skill_objections(transcript).catch((err) => ({ error: String(err) })),
    skill_sentiment(transcript).catch((err) => ({ error: String(err) })),
    skill_productFit(transcript).catch((err) => ({ error: String(err) })),
    skill_relationship(transcript).catch((err) => ({ error: String(err) })),
  ]);
  return [
    { skill: "painPoints", output: pain },
    { skill: "objections", output: objections },
    { skill: "sentiment", output: sentiment },
    { skill: "productFit", output: fit },
    { skill: "relationship", output: relationship },
  ];
}
