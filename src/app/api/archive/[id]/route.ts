import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getPublicUrl } from "@/lib/storage";
import { parseReportJson } from "@/lib/archive/records";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAuth(_request);
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  const record = await prisma.complianceRecord.findFirst({
    where: { id, userId: session.id },
  });

  if (!record) {
    return NextResponse.json({ error: "记录不存在" }, { status: 404 });
  }

  return NextResponse.json({
    record: {
      ...record,
      report: parseReportJson(record.reportJson),
      sourceUrl: record.sourceKey ? getPublicUrl(record.sourceKey) : null,
      resultUrl: record.resultKey ? getPublicUrl(record.resultKey) : null,
    },
  });
}
