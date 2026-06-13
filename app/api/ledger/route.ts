import { NextResponse } from "next/server";
import { listActions } from "@/lib/butterbase";

export async function GET() {
  const data = await listActions(100);
  return NextResponse.json(data);
}
