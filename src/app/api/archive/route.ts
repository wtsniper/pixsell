import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getPublicUrl } from "@/lib/storage";
import { processRejectionFeedback } from "@/lib/stats/category-rates";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const asin = request.nextUrl.searchParams.get("asin");
  const limit = Math.min(50, parseInt(request.nextUrl.searchParams.get("limit") ?? "30", 10));

  const records = await prisma.complianceRecord.findMany({
    where: {
      userId: session.id,
      ...(asin ? { asin: asin.toUpperCase() } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return NextResponse.json({
    records: records.map((r) => ({
      id: r.id,
      asin: r.asin,
      category: r.category,
      recordType: r.recordType,
      fileName: r.fileName,
      passed: r.passed,
      riskScore: r.riskScore,
      riskLevel: r.riskLevel,
      sourceUrl: r.sourceKey ? getPublicUrl(r.sourceKey) : null,
      resultUrl: r.resultKey ? getPublicUrl(r.resultKey) : null,
      createdAt: r.createdAt,
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  try {
    const { recordId, asin, reason, notes } = await request.json();
    if (!recordId && !asin) {
      return NextResponse.json({ error: "请提供 recordId 或 asin" }, { status: 400 });
    }

    const feedback = await prisma.rejectionFeedback.create({
      data: {
        userId: session.id,
        recordId: recordId ?? null,
        asin: asin?.toUpperCase() ?? null,
        reason: reason ?? null,
        notes: notes ?? null,
      },
    });

    void processRejectionFeedback(feedback.id);

    return NextResponse.json({ feedback });
  } catch (error) {
    console.error("[archive feedback]", error);
    return NextResponse.json({ error: "提交失败" }, { status: 500 });
  }
}
