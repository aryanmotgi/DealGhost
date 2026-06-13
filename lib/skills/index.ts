import { parallelComplete } from "@/lib/nebius";

export interface SkillResult {
  skill: string;
  output: object;
}

const SKILLS = [
  {
    name: "sentiment",
    system: `Extract overall sentiment from this sales call. Return JSON:
{"overall": "positive|neutral|negative", "score": <-1.0 to 1.0>, "summary": "<1 sentence>", "key_phrases": ["<phrase>"], "prospect_energy": "engaged|neutral|disengaged|hostile"}`,
  },
  {
    name: "pain_points",
    system: `Extract the prospect's pain points from this sales call. Return JSON:
{"pain_points": [{"description": "<what they said>", "severity": "low|medium|high", "minute": <int>, "category": "process|cost|tool|people|growth"}], "primary_pain": "<top pain point>"}`,
  },
  {
    name: "objections",
    system: `Extract all objections raised by the prospect. Return JSON:
{"objections": [{"objection": "<exact objection>", "type": "price|timing|fit|competitor|internal|authority", "handled": true|false, "rep_response": "<how rep responded>", "minute": <int>}], "unresolved_count": <int>}`,
  },
  {
    name: "use_case",
    system: `Extract the prospect's intended use case and product fit signals. Return JSON:
{"use_case": "<how they want to use the product>", "fit_score": <0-10>, "departments": ["<dept>"], "success_metrics": ["<metric>"], "timeline": "<when they want to buy/implement>", "budget_signal": "confirmed|mentioned|unknown|objected"}`,
  },
  {
    name: "competitor",
    system: `Extract competitor intelligence from this sales call. Return JSON:
{"competitors": [{"name": "<company>", "mentioned_at_minute": <int>, "context": "<why mentioned>", "sentiment": "positive|neutral|negative", "is_active_eval": true|false}], "competitive_risk": "low|medium|high", "differentiator_gaps": ["<gap the rep failed to address>"]}`,
  },
  {
    name: "churn_signals",
    system: `Extract churn and deal-risk signals from this sales call. Return JSON:
{"signals": [{"type": "pricing_objection|champion_disengaged|champion_silence|competitor_mentioned|no_executive_sponsor|sentiment_negative|follow_up_missed|category_fit|build_internal|exec_disengaged", "description": "<what happened>", "severity": "low|medium|high", "minute": <int>}], "risk_score": <0-100>, "predicted_outcome": "win|loss|stall"}`,
  },
];

export async function runAllSkills(
  transcriptBody: string,
  transcriptId: string,
  company: string,
  outcome: string
): Promise<SkillResult[]> {
  const context = `Company: ${company}\nOutcome: ${outcome}\nTranscript ID: ${transcriptId}\n\n${transcriptBody}`;

  const prompts = SKILLS.map((s) => ({ system: s.system, user: context }));
  const raw = await parallelComplete(prompts);

  return raw.map((json, i) => {
    let output: object = {};
    try {
      output = JSON.parse(json);
    } catch {
      output = { error: "parse_failed", raw: json.slice(0, 200) };
    }
    return { skill: SKILLS[i].name, output };
  });
}
