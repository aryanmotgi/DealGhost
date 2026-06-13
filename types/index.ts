export type DealStatus = "won" | "lost" | "open";

export type SignalType =
  | "pricing_objection"
  | "champion_disengaged"
  | "champion_silence"
  | "competitor_mentioned"
  | "no_executive_sponsor"
  | "sentiment_negative"
  | "follow_up_missed"
  | "category_fit"
  | "build_internal"
  | "exec_disengaged";

export type Severity = "low" | "medium" | "high";

export type SignalSource = "ai" | "auto";

export interface Signal {
  id: string;
  type: SignalType;
  description: string;
  severity: Severity;
  minuteInCall: number;
  source?: SignalSource;
  resolved?: boolean;
}

export interface Deal {
  id: string;
  name: string;
  companyName: string;
  status: DealStatus;
  createdAt: string;
  signals: Signal[];
  arrAtRisk?: number;
  predictedLossInDays?: number;
  lastContactAt?: string;
  isSavedDeal?: boolean;
  savedDealNote?: string;
  hadEarlyWarningResolved?: boolean;
  competitor?: string;
  piiRedacted?: boolean;
}

export interface Pattern {
  id: string;
  name: string;
  description: string;
  confidence: number;
  signalTypes: SignalType[];
  dealsFoundIn: number;
}

export interface RiskAssessment {
  dealId: string;
  riskScore: number;
  matchedPatterns: Pattern[];
  topSignals: Signal[];
  recommendation: string;
}

export interface MemoryDepthPoint {
  deals: number;
  confidence: number;
}
