import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { buildBatchResultsZip } from "@/lib/batch/build-results-zip";
import { BatchStatus } from "@/lib/constants";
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

  if (job.status !== BatchStatus.COMPLETED) {
    return NextResponse.json({ error: "任务尚未完成" }, { status: 400 });
  }

  const hasImages = job.items.some((i) => i.resultKey);
  const hasReports = job.items.some((i) => i.reportJson);
  if (!hasImages && !hasReports) {
    return NextResponse.json({ error: "无可用结果" }, { status: 400 });
  }

  const zipBuffer = await buildBatchResultsZip(job, job.items);
  const filename = `pixsell-batch-${job.id.slice(0, 8)}.zip`;

  return new NextResponse(new Uint8Array(zipBuffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
