import { NextRequest, NextResponse } from "next/server";
import { butterbase } from "@/lib/butterbase";

export async function GET(req: NextRequest) {
  const dealId = req.nextUrl.searchParams.get("dealId");

  if (dealId) {
    const signals = await butterbase.getSignalsForDeal(dealId);
    return NextResponse.json({ signals });
  }

  // No dealId — return all deals with their signals
  const deals = await butterbase.getAllDeals();
  const signals = deals.flatMap((d) => d.signals ?? []);
  return NextResponse.json({ signals });
}
