import { NextResponse } from "next/server";
import { butterbase } from "@/lib/butterbase";

export async function GET() {
  const [deals, patterns] = await Promise.all([
    butterbase.getAllDeals(),
    butterbase.getAllPatterns(),
  ]);
  return NextResponse.json({ deals, patterns });
}
