import "server-only";
import { butterbase } from "@/lib/butterbase";
import { allDeals as mockDeals, patterns as mockPatterns } from "@/lib/mockData";
import type { Deal, Pattern, RiskAssessment } from "@/types";

export async function fetchDeals(): Promise<{ deals: Deal[]; source: "live" | "mock" }> {
  try {
    const deals = await butterbase.getAllDeals();
    if (deals.length === 0) return { deals: mockDeals, source: "mock" };
    return { deals, source: butterbase.mode === "live" ? "live" : "mock" };
  } catch (err) {
    console.error("[dataSource] fetchDeals fell back to mock:", (err as Error).message);
    return { deals: mockDeals, source: "mock" };
  }
}

export async function fetchPatterns(): Promise<{ patterns: Pattern[]; source: "live" | "mock" }> {
  try {
    const patterns = await butterbase.getAllPatterns();
    if (patterns.length === 0) return { patterns: mockPatterns, source: "mock" };
    return { patterns, source: butterbase.mode === "live" ? "live" : "mock" };
  } catch (err) {
    console.error("[dataSource] fetchPatterns fell back to mock:", (err as Error).message);
    return { patterns: mockPatterns, source: "mock" };
  }
}

export async function fetchRiskAssessments(): Promise<{
  assessments: RiskAssessment[];
  source: "live" | "mock";
}> {
  try {
    const assessments = await butterbase.getAllRiskAssessments();
    return { assessments, source: butterbase.mode === "live" ? "live" : "mock" };
  } catch (err) {
    console.error("[dataSource] fetchRiskAssessments returned empty:", (err as Error).message);
    return { assessments: [], source: "mock" };
  }
}
