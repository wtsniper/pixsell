import { NextRequest, NextResponse } from "next/server";
import { ImageStatus, TransactionType } from "@/lib/constants";
import { requireAuth } from "@/lib/auth";
import { deductCredits, refundCredits, FIX_COST, FIX_COST_MULTI } from "@/lib/credits";
import {
  fixWhiteBackground,
  fixMultiPlatform,
  type FixMethod,
} from "@/lib/fix/white-bg";
import { buildExportFilename, PLATFORM_EXPORT } from "@/lib/fix/export";
import { uploadFile, getPublicUrl } from "@/lib/storage";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import type { FixExportFile } from "@/lib/compliance/types";
import { saveComplianceRecord } from "@/lib/archive/records";
import { computeImageHash, getUserArchiveHashes } from "@/lib/archive/image-hashes";
import { RecordType } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  let imageId: string | undefined;
  let deducted = false;
  let creditCost = FIX_COST;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const exportMode = formData.get("exportMode")?.toString() || "amazon";
    const category = parseCategory(formData.get("category")?.toString());
    const asin = formData.get("asin")?.toString()?.trim();

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "请上传图片" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "仅支持 JPG、PNG、WEBP" }, { status: 400 });
    }

    creditCost = exportMode === "multi" ? FIX_COST_MULTI : FIX_COST;
    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const ext = file.type.includes("png") ? "png" : "jpg";
    const sourceKey = `uploads/${session.id}/${Date.now()}-source.${ext}`;

    await uploadFile(sourceKey, inputBuffer, file.type);

    const record = await prisma.processedImage.create({
      data: {
        userId: session.id,
        status: ImageStatus.PROCESSING,
        sourceKey,
        creditsUsed: creditCost,
      },
    });
    imageId = record.id;

    await deductCredits(
      session.id,
      creditCost,
      TransactionType.FIX_IMAGE,
      exportMode === "multi" ? "白底修复+全平台导出" : "白底主图修复",
      imageId
    );
    deducted = true;

    const exports: FixExportFile[] = [];
    let method: FixMethod = "sharp";
    let primaryBuffer: Buffer;

    if (exportMode === "multi") {
      const multi = await fixMultiPlatform(inputBuffer);
      method = multi.method;

      for (const result of multi.results) {
        const filename = buildExportFilename(result.platform, asin);
        const resultKey = `results/${session.id}/${record.id}-${result.platform}.jpg`;
        await uploadFile(resultKey, result.buffer, "image/jpeg");
        exports.push({
          platform: result.platform,
          label: PLATFORM_EXPORT[result.platform].label,
          url: getPublicUrl(resultKey),
          width: result.width,
          height: result.height,
          filename,
        });
      }
      primaryBuffer = multi.results.find((r) => r.platform === "amazon")!.buffer;
    } else {
      const fixed = await fixWhiteBackground(inputBuffer, "amazon");
      method = fixed.method;
      primaryBuffer = fixed.buffer;
      const filename = buildExportFilename("amazon", asin);
      const resultKey = `results/${session.id}/${record.id}.jpg`;
      await uploadFile(resultKey, fixed.buffer, "image/jpeg");
      exports.push({
        platform: "amazon",
        label: PLATFORM_EXPORT.amazon.label,
        url: getPublicUrl(resultKey),
        width: fixed.width,
        height: fixed.height,
        filename,
      });
    }

    const imageHash = await computeImageHash(primaryBuffer);
    const archiveHashes = await getUserArchiveHashes(session.id);
    const compliance = await checkAmazonMainImage(primaryBuffer, {
      category,
      imageHash,
      archiveHashes,
      skipStoreDuplicate: true,
    });

    if (!compliance.passed && deducted && imageId) {
      await refundCredits(session.id, creditCost, "修复后仍未合规，积分退还", imageId);
      deducted = false;
    }

    await prisma.processedImage.update({
      where: { id: record.id },
      data: {
        status: compliance.passed ? ImageStatus.COMPLETED : ImageStatus.FAILED,
        resultKey:
          exportMode === "multi"
            ? `results/${session.id}/${record.id}-amazon.jpg`
            : `results/${session.id}/${record.id}.jpg`,
        asin: asin || null,
        category,
        width: exports[0]?.width,
        height: exports[0]?.height,
        error: compliance.passed ? null : "修复后仍存在不合规项",
        completedAt: new Date(),
      },
    });

    const archiveRecord = await saveComplianceRecord({
      userId: session.id,
      report: compliance,
      recordType: RecordType.FIX,
      asin,
      fileName: file.name,
      sourceKey,
      resultKey:
        exportMode === "multi"
          ? `results/${session.id}/${record.id}-amazon.jpg`
          : `results/${session.id}/${record.id}.jpg`,
      imageId: record.id,
      perceptualHash: imageHash,
    });

    return NextResponse.json({
      imageId: record.id,
      recordId: archiveRecord.id,
      // 始终返回生成文件；合规未通过时 exportGate 仍提示风险，但不隐藏下载
      exports,
      exportBlocked: !compliance.exportGate.allowed,
      exportGate: compliance.exportGate,
      resultUrl: exports[0]?.url,
      width: exports[0]?.width,
      height: exports[0]?.height,
      method,
      creditsUsed: compliance.passed ? creditCost : 0,
      refunded: !compliance.passed,
      partial: !compliance.passed,
      compliance,
    });
  } catch (error) {
    console.error("[fix/white-bg]", error);

    if (deducted && imageId) {
      try {
        await refundCredits(session.id, creditCost, "修复失败退还", imageId);
        await prisma.processedImage.update({
          where: { id: imageId },
          data: {
            status: ImageStatus.FAILED,
            error: error instanceof Error ? error.message : "修复失败",
          },
        });
      } catch (refundErr) {
        console.error("[fix/white-bg] refund failed:", refundErr);
      }
    }

    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return NextResponse.json({ error: "积分不足" }, { status: 402 });
    }

    return NextResponse.json({ error: "修复失败，积分已退还" }, { status: 500 });
  }
}
