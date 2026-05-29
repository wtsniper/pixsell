import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { processRejectionFeedback, refreshCategoryStatsFromData } from "@/lib/stats/category-rates";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireAdmin(request);
  if (session instanceof NextResponse) return session;

  const status = request.nextUrl.searchParams.get("status") ?? "PENDING";
  const feedbacks = await prisma.rejectionFeedback.findMany({
    where: { status },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { user: { select: { email: true } } },
  });

  return NextResponse.json({ feedbacks });
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin(request);
  if (session instanceof NextResponse) return session;

  const { feedbackId, action } = await request.json();

  if (action === "refresh_stats") {
    await refreshCategoryStatsFromData();
    return NextResponse.json({ success: true });
  }

  if (feedbackId) {
    await processRejectionFeedback(feedbackId);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "invalid action" }, { status: 400 });
}
