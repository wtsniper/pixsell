import { NextResponse } from "next/server";
import { getRuleChangelog } from "@/lib/rules/notify";
import { CURRENT_RULE_VERSION } from "@/lib/rules/version";

export async function GET() {
  const changelog = await getRuleChangelog();
  return NextResponse.json({ current: CURRENT_RULE_VERSION, changelog });
}
