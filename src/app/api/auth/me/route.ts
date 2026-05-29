import { NextResponse } from "next/server";
import { getSessionFromRequest, isAdminRole } from "@/lib/auth";
import { getCreditBalance, ADMIN_DISPLAY_CREDITS, isAdminUser } from "@/lib/credits";
import { hasAppealPackAccess } from "@/lib/entitlements";

export async function GET(request: Request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const unlimitedCredits = isAdminRole(session.role);
  const balance = unlimitedCredits
    ? ADMIN_DISPLAY_CREDITS
    : await getCreditBalance(session.id);

  const isAdmin = await isAdminUser(session.id, session.role);
  const appealPackAccess = isAdmin || (await hasAppealPackAccess(session.id));

  return NextResponse.json({
    user: {
      ...session,
      credits: balance,
      unlimitedCredits,
      appealPackAccess,
    },
  });
}
