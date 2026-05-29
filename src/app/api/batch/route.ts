import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { BatchMode, BatchStatus } from "@/lib/constants";
import { parseCategory } from "@/lib/compliance";
import { extractImagesFromZip, parseCsvAsinMap } from "@/lib/batch/zip";
import { processBatchJob, resultUrlForItem } from "@/lib/batch/processor";
import { extractAsinFromFilename } from "@/lib/archive/records";
import { uploadFile } from "@/lib/storage";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const jobs = await prisma.batchJob.findMany({
    where: { userId: session.id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      items: { select: { id: true, fileName: true, passed: true, riskScore: true, status: true } },
    },
  });

  return NextResponse.json({ jobs });
}

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  try {
    const formData = await request.formData();
    const zipFile = formData.get("zip");
    const csvFile = formData.get("csv");
    const mode = formData.get("mode")?.toString() || BatchMode.CHECK;
    const category = parseCategory(formData.get("category")?.toString());

    if (!zipFile || !(zipFile instanceof File)) {
      return NextResponse.json({ error: "请上传 ZIP 文件" }, { status: 400 });
    }

    if (!Object.values(BatchMode).includes(mode as (typeof BatchMode)[keyof typeof BatchMode])) {
      return NextResponse.json({ error: "无效的处理模式" }, { status: 400 });
    }

    const zipBuffer = Buffer.from(await zipFile.arrayBuffer());
    const entries = await extractImagesFromZip(zipBuffer);

    let asinMap = new Map<string, string>();
    if (csvFile instanceof File && csvFile.size > 0) {
      asinMap = parseCsvAsinMap(await csvFile.text());
    }

    const zipKey = `batch/${session.id}/${Date.now()}-upload.zip`;
    await uploadFile(zipKey, zipBuffer, "application/zip");

    const job = await prisma.batchJob.create({
      data: {
        userId: session.id,
        status: BatchStatus.PROCESSING,
        mode,
        category,
        totalItems: entries.length,
        zipKey,
        items: {
          create: entries.map((e) => ({
            fileName: e.fileName,
            asin: asinMap.get(e.fileName.toLowerCase()) ?? extractAsinFromFilename(e.fileName),
            status: "PENDING",
          })),
        },
      },
      include: { items: true },
    });

    await processBatchJob(job.id, entries, session.id);

    const completed = await prisma.batchJob.findUnique({
      where: { id: job.id },
      include: { items: { orderBy: { fileName: "asc" } } },
    });

    const items = (completed?.items ?? []).map((item) => ({
      ...item,
      resultUrl: resultUrlForItem(item.resultKey),
    }));

    return NextResponse.json({ job: completed ? { ...completed, items } : null });
  } catch (error) {
    console.error("[batch]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "批量处理失败" },
      { status: 500 }
    );
  }
}
