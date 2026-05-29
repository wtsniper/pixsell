import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { parseCategory } from "@/lib/compliance";
import { fetchSourcedImages, parseImageUrls } from "@/lib/sourcing/1688";
import { processBatchJob } from "@/lib/batch/processor";
import { extractAsinFromFilename } from "@/lib/archive/records";
import { consumeSkuAudit } from "@/lib/entitlements";
import { BatchMode, BatchStatus } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  try {
    const body = await request.json();
    const urls = parseImageUrls(body.urls ?? "");
    const mode = body.mode ?? BatchMode.CHECK;
    const category = parseCategory(body.category);

    if (urls.length === 0) {
      return NextResponse.json({ error: "请粘贴至少一个图片直链 URL" }, { status: 400 });
    }

    const entries = await fetchSourcedImages(urls);

    const job = await prisma.batchJob.create({
      data: {
        userId: session.id,
        status: BatchStatus.PROCESSING,
        mode,
        category,
        sourceType: "1688_urls",
        totalItems: entries.length,
        items: {
          create: entries.map((e) => ({
            fileName: e.fileName,
            asin: extractAsinFromFilename(e.fileName),
            status: "PENDING",
          })),
        },
      },
    });

    if (mode === BatchMode.CHECK) {
      try {
        await consumeSkuAudit(session.id, entries.length);
      } catch {
        /* free check still allowed without SKU pack */
      }
    }

    await processBatchJob(
      job.id,
      entries.map((e) => ({ fileName: e.fileName, buffer: e.buffer })),
      session.id
    );

    const completed = await prisma.batchJob.findUnique({
      where: { id: job.id },
      include: { items: true },
    });

    return NextResponse.json({ job: completed });
  } catch (error) {
    console.error("[sourcing/1688]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "1688 流水线失败" },
      { status: 500 }
    );
  }
}
