import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { resultUrlForItem } from "@/lib/batch/processor";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAuth(_request);
  if (session instanceof NextResponse) return session;

  const { id } = await params;
  const job = await prisma.batchJob.findFirst({
    where: { id, userId: session.id },
    include: { items: { orderBy: { fileName: "asc" } } },
  });

  if (!job) {
    return NextResponse.json({ error: "任务不存在" }, { status: 404 });
  }

  const items = job.items.map((item) => ({
    ...item,
    resultUrl: resultUrlForItem(item.resultKey),
  }));

  return NextResponse.json({ job: { ...job, items } });
}
