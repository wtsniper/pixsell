import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const records = await prisma.complianceRecord.findMany({
    where: { userId: session.id },
    select: {
      id: true,
      asin: true,
      fileName: true,
      passed: true,
      riskScore: true,
      riskLevel: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const total = records.length;
  const failed = records.filter((r) => !r.passed).length;
  const highRisk = records.filter((r) => r.riskScore >= 50).length;
  const avgRisk =
    total > 0 ? Math.round(records.reduce((s, r) => s + r.riskScore, 0) / total) : 0;

  const recentIssues = records
    .filter((r) => !r.passed || r.riskScore >= 50)
    .slice(0, 8)
    .map((r) => ({
      id: r.id,
      asin: r.asin,
      fileName: r.fileName,
      riskScore: r.riskScore,
      passed: r.passed,
      createdAt: r.createdAt,
    }));

  const asinMap = new Map<string, { count: number; maxRisk: number; failed: number }>();
  for (const r of records) {
    const key = r.asin ?? r.fileName ?? r.id;
    const cur = asinMap.get(key) ?? { count: 0, maxRisk: 0, failed: 0 };
    cur.count++;
    cur.maxRisk = Math.max(cur.maxRisk, r.riskScore);
    if (!r.passed) cur.failed++;
    asinMap.set(key, cur);
  }

  const riskyAsins = [...asinMap.entries()]
    .filter(([, v]) => v.failed > 0 || v.maxRisk >= 50)
    .map(([key, v]) => ({ key, ...v }))
    .sort((a, b) => b.maxRisk - a.maxRisk)
    .slice(0, 10);

  return NextResponse.json({
    summary: {
      total,
      failed,
      highRisk,
      avgRisk,
      passRate: total > 0 ? Math.round(((total - failed) / total) * 100) : 100,
    },
    recentIssues,
    riskyAsins,
  });
}
