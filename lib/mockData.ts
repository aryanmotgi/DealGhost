import type { Deal, MemoryDepthPoint, Pattern, Signal } from "@/types";

const TODAY = new Date("2026-06-12T12:00:00Z");

function daysAgo(n: number): string {
  const d = new Date(TODAY.getTime() - n * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

function daysBetween(iso: string): number {
  const ms = TODAY.getTime() - new Date(iso).getTime();
  return Math.floor(ms / (24 * 60 * 60 * 1000));
}

const sig = (
  id: string,
  type: Signal["type"],
  description: string,
  severity: Signal["severity"],
  minuteInCall: number,
  source: Signal["source"] = "ai",
  resolved = false
): Signal => ({ id, type, description, severity, minuteInCall, source, resolved });

const baseLostDeals: Deal[] = [
  // 1 — pricing only, no competitor
  {
    id: "deal_lost_northwind",
    name: "FY26 Sales Coaching Rollout",
    companyName: "Northwind Telemetry",
    status: "lost",
    createdAt: daysAgo(140),
    piiRedacted: true,
    signals: [
      sig("nw_1", "pricing_objection", "Director said $48K was '70% above where we modeled.'", "high", 10),
      sig("nw_2", "pricing_objection", "Procurement returned with 'budget reallocated to FY27' on call 3.", "high", 14),
      sig("nw_3", "follow_up_missed", "Pricing options sent, no response for 11 days.", "medium", 0),
      sig("nw_4", "sentiment_negative", "Tone shifted to 'this is going to be hard' on call 2.", "medium", 22),
    ],
  },
  // 2 — pricing only, no competitor
  {
    id: "deal_lost_apex",
    name: "Enterprise Pilot",
    companyName: "Apex Vendor Cloud",
    status: "lost",
    createdAt: daysAgo(180),
    piiRedacted: true,
    signals: [
      sig("ax_1", "pricing_objection", "VP Sales: 'price tag is a stretch even with a 20% discount.'", "high", 16),
      sig("ax_2", "pricing_objection", "Asked for performance-based pricing — never executed.", "high", 33),
      sig("ax_3", "follow_up_missed", "Two follow-ups went unanswered.", "high", 0),
    ],
  },
  // 3 — champion engaged early then disengaged, CFO was on calls then went quiet
  {
    id: "deal_lost_marlowe",
    name: "Q4 Platform Standardization",
    companyName: "Marlowe Industrial",
    status: "lost",
    createdAt: daysAgo(95),
    piiRedacted: true,
    signals: [
      sig("ml_1", "champion_disengaged", "RevOps lead stopped replying after week 5.", "high", 0),
      sig("ml_2", "exec_disengaged", "CFO attended call 1 then declined call 3 and 4.", "high", 2),
      sig("ml_3", "follow_up_missed", "Mutual action plan went 14 days without movement.", "medium", 0),
      sig("ml_4", "sentiment_negative", "Champion described project as 'maybe next half.'", "medium", 27),
    ],
  },
  // 4 — champion + CFO disengaged
  {
    id: "deal_lost_oakcrest",
    name: "Annual Tooling Refresh",
    companyName: "Oakcrest Capital",
    status: "lost",
    createdAt: daysAgo(205),
    piiRedacted: true,
    signals: [
      sig("ok_1", "exec_disengaged", "CFO joined kickoff then deferred all follow-ups to procurement.", "high", 3),
      sig("ok_2", "champion_disengaged", "Sales Director stopped attending standing call after call 4.", "high", 0),
      sig("ok_3", "no_executive_sponsor", "No replacement exec sponsor was identified.", "medium", 5),
      sig("ok_4", "follow_up_missed", "POV proposal sent, no acknowledgement for 9 days.", "medium", 0),
    ],
  },
  // 5 — category fit, built internally
  {
    id: "deal_lost_cinder",
    name: "Pipeline Conversion Initiative",
    companyName: "Cinder Studios",
    status: "lost",
    createdAt: daysAgo(255),
    piiRedacted: true,
    signals: [
      sig("cn_1", "category_fit", "VP Rev: 'this doesn't map to my top three problems.'", "high", 12),
      sig("cn_2", "build_internal", "Eng team scoped a 6-week internal build instead.", "high", 25),
      sig("cn_3", "sentiment_negative", "Champion lost interest after demo — 'futuristic, not urgent.'", "medium", 14),
    ],
  },
  // 6 — Gong specifically
  {
    id: "deal_lost_granite",
    name: "Series C Sales Stack Upgrade",
    companyName: "Granite & Sons",
    status: "lost",
    createdAt: daysAgo(60),
    piiRedacted: true,
    competitor: "Gong",
    signals: [
      sig("gr_1", "competitor_mentioned", "VP Sales: 'Gong's coaching workflow is what my CRO already trusts.'", "high", 9),
      sig("gr_2", "competitor_mentioned", "Internal slack screenshot referenced Gong as default choice.", "high", 31),
      sig("gr_3", "exec_disengaged", "COO called the category 'speculative' on call 2.", "high", 17),
      sig("gr_4", "pricing_objection", "Tools committee cap was $30K — Gong came in at $26K.", "medium", 15),
    ],
  },
];

const baseWonDeals: Deal[] = [
  // Clean win — Riverline
  {
    id: "deal_won_riverline",
    name: "FY26 Loss Prevention Initiative",
    companyName: "Riverline Health",
    status: "won",
    createdAt: daysAgo(270),
    piiRedacted: true,
    signals: [],
  },
  // Clean win — Bramble
  {
    id: "deal_won_bramble",
    name: "RevOps Modernization",
    companyName: "Bramble Labs",
    status: "won",
    createdAt: daysAgo(220),
    piiRedacted: true,
    signals: [],
  },
  // Clean win — Cobalt
  {
    id: "deal_won_cobalt",
    name: "Multi-Region Rollout",
    companyName: "Cobalt Freight",
    status: "won",
    createdAt: daysAgo(65),
    piiRedacted: true,
    signals: [],
  },
  // False-positive win — Marigold
  {
    id: "deal_won_marigold",
    name: "Q2 Coaching Pilot",
    companyName: "Marigold Therapeutics",
    status: "won",
    createdAt: daysAgo(110),
    piiRedacted: true,
    hadEarlyWarningResolved: true,
    signals: [
      sig(
        "mg_1",
        "pricing_objection",
        "CFO flagged premium-tier minimums on call 2. Rep restructured to phased pricing; resolved on call 3.",
        "low",
        18,
        "ai",
        true
      ),
    ],
  },
  // Save story — Coastal Harbor (DealGhost alert → rep acted → closed)
  {
    id: "deal_won_coastal",
    name: "Enterprise Expansion (DealGhost-Saved)",
    companyName: "Coastal Harbor Systems",
    status: "won",
    createdAt: daysAgo(48),
    piiRedacted: true,
    isSavedDeal: true,
    savedDealNote:
      "DealGhost fired alert day 8 (champion_silence + no_exec_sponsor). Rep introduced exec sponsor day 10. Deal closed day 34.",
    signals: [
      sig(
        "ch_1",
        "no_executive_sponsor",
        "Director-level champion had no VP sponsor through day 8.",
        "high",
        4,
        "ai",
        true
      ),
      sig(
        "ch_2",
        "champion_silence",
        "Champion went silent for 6 days; alert fired day 8.",
        "high",
        0,
        "auto",
        true
      ),
    ],
  },
];

// Open: Voltaire — auto silence + AI signals
const voltaireLastContact = daysAgo(9);

const voltaireBaseSignals: Signal[] = [
  sig("vt_1", "pricing_objection", "Champion: 'Your $48K is well above what we modeled for FY26.'", "high", 11),
  sig("vt_2", "pricing_objection", "Followed up call 3 with 'even at $35K it's a stretch.'", "high", 6),
  sig("vt_3", "competitor_mentioned", "Relay quote came in at $24K. 'Demo was sharp.'", "high", 9),
  sig("vt_4", "no_executive_sponsor", "CRO declined intro; heads-down on Series B narrative.", "high", 3),
  sig("vt_5", "sentiment_negative", "Q2 numbers came in soft; energy on team has 'cooled a bit.'", "medium", 23),
];

const voltaire: Deal = {
  id: "deal_open_voltaire",
  name: "Series B Sales Enablement",
  companyName: "Voltaire Robotics",
  status: "open",
  createdAt: daysAgo(18),
  piiRedacted: true,
  arrAtRisk: 2_400_000,
  predictedLossInDays: 8,
  lastContactAt: voltaireLastContact,
  competitor: "Relay",
  signals: voltaireBaseSignals,
};

export function withAutoSignals(deal: Deal): Deal {
  if (!deal.lastContactAt) return deal;
  const silence = daysBetween(deal.lastContactAt);
  if (silence <= 7) return deal;
  if (deal.signals.some((s) => s.type === "champion_silence")) return deal;
  const autoSig = sig(
    `${deal.id}_auto_silence`,
    "champion_silence",
    `Champion silent ${silence} days — auto detected`,
    "high",
    0,
    "auto"
  );
  return { ...deal, signals: [...deal.signals, autoSig] };
}

export const lostDeals: Deal[] = baseLostDeals;
export const wonDeals: Deal[] = baseWonDeals;
export const openDeals: Deal[] = [withAutoSignals(voltaire)];

export const allDeals: Deal[] = [...lostDeals, ...wonDeals, ...openDeals];

export const patterns: Pattern[] = [
  {
    id: "pattern_price_fade",
    name: "Price Shock + Champion Fade",
    description:
      "Hard pricing pushback early followed by champion silence within 2 follow-ups. Strongest leading indicator of loss across all closed-lost deals in the last 12 months.",
    confidence: 0.94,
    signalTypes: ["pricing_objection", "champion_silence", "sentiment_negative"],
    dealsFoundIn: 4,
  },
  {
    id: "pattern_exec_collapse",
    name: "Exec Sponsor Collapse",
    description:
      "Executive sponsor present early then disengages. Champion alone cannot move budget. Pattern emerges in 100% of mid-market deals over $40K where the exec drops after call 1.",
    confidence: 0.88,
    signalTypes: ["exec_disengaged", "champion_disengaged", "no_executive_sponsor"],
    dealsFoundIn: 3,
  },
  {
    id: "pattern_competitor_gravity",
    name: "Incumbent Competitor Gravity",
    description:
      "When a named competitor is praised unprompted by an exec, deal velocity collapses. Mentions of trusted incumbents predict 85% of competitive losses.",
    confidence: 0.81,
    signalTypes: ["competitor_mentioned", "pricing_objection"],
    dealsFoundIn: 2,
  },
];

export const memoryDepth: MemoryDepthPoint[] = [
  { deals: 3, confidence: 0.42 },
  { deals: 5, confidence: 0.61 },
  { deals: 7, confidence: 0.72 },
  { deals: 8, confidence: 0.78 },
  { deals: 9, confidence: 0.94 },
];

export function getCurrentSilenceDays(): number | null {
  if (!voltaire.lastContactAt) return null;
  return daysBetween(voltaire.lastContactAt);
}
