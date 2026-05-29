import { BatchMode, BatchStatus, ImageStatus, RecordType, TransactionType } from "@/lib/constants";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import type { ProductCategory } from "@/lib/compliance/types";
import { saveComplianceRecord, extractAsinFromFilename } from "@/lib/archive/records";
import { computeImageHash, getUserArchiveHashes } from "@/lib/archive/image-hashes";
import { getKnownInfringementHashes } from "@/lib/compliance/infringement-library";
import {
  deductCredits,
  refundCredits,
  FIX_COST,
  FIX_COST_MULTI,
} from "@/lib/credits";
import { fixWhiteBackground, fixMultiPlatform } from "@/lib/fix/white-bg";
import { buildExportFilename, PLATFORM_EXPORT } from "@/lib/fix/export";
import { uploadFile, getPublicUrl } from "@/lib/storage";
import { prisma } from "@/lib/prisma";
import type { ZipImageEntry } from "./zip";

export async function processBatchJob(
  batchId: string,
  entries: ZipImageEntry[],
  userId: string
) {
  const job = await prisma.batchJob.findUnique({ where: { id: batchId } });
  if (!job) throw new Error("Batch job not found");

  const category = parseCategory(job.category) as ProductCategory;
  const mode = job.mode as (typeof BatchMode)[keyof typeof BatchMode];
  const creditPerItem =
    mode === BatchMode.FIX_MULTI ? FIX_COST_MULTI : mode === BatchMode.FIX_AMAZON ? FIX_COST : 0;

  let creditsUsed = 0;
  let passedItems = 0;
  let failedItems = 0;

  await prisma.batchJob.update({
    where: { id: batchId },
    data: { status: BatchStatus.PROCESSING },
  });

  const items = await prisma.batchItem.findMany({
    where: { batchId },
    orderBy: { fileName: "asc" },
  });

  const archiveHashes = await getUserArchiveHashes(userId);
  const knownHashes = await getKnownInfringementHashes();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const entry = entries.find((e) => e.fileName === item.fileName);
    if (!entry) continue;

    try {
      if (creditPerItem > 0) {
        await deductCredits(
          userId,
          creditPerItem,
          TransactionType.FIX_IMAGE,
          `批量修复 · ${item.fileName}`,
          batchId
        );
      }

      const asin = item.asin ?? extractAsinFromFilename(item.fileName);
      const imageHash = await computeImageHash(entry.buffer);
      let report;
      let resultKey: string | undefined;

      if (mode === BatchMode.CHECK) {
        const sourceKey = `batch/${userId}/${batchId}/${item.fileName}`;
        await uploadFile(sourceKey, entry.buffer, "image/jpeg");
        report = await checkAmazonMainImage(entry.buffer, {
          category,
          imageHash,
          archiveHashes,
          knownHashes,
        });
        await saveComplianceRecord({
          userId,
          report,
          recordType: RecordType.CHECK,
          asin,
          fileName: item.fileName,
          sourceKey,
          perceptualHash: imageHash,
        });
      } else {
        const sourceKey = `batch/${userId}/${batchId}/${item.fileName}`;
        await uploadFile(sourceKey, entry.buffer, "image/jpeg");

        if (mode === BatchMode.FIX_MULTI) {
          const multi = await fixMultiPlatform(entry.buffer);
          const amazon = multi.results.find((r) => r.platform === "amazon")!;
          resultKey = `batch/${userId}/${batchId}/${item.id}-amazon.jpg`;
          await uploadFile(resultKey, amazon.buffer, "image/jpeg");
          report = await checkAmazonMainImage(amazon.buffer, {
            category,
            imageHash,
            archiveHashes,
            knownHashes,
            skipStoreDuplicate: true,
          });

          for (const result of multi.results) {
            if (result.platform === "amazon") continue;
            const ttsKey = `batch/${userId}/${batchId}/${item.id}-tts.jpg`;
            await uploadFile(ttsKey, result.buffer, "image/jpeg");
          }
        } else {
          const fixed = await fixWhiteBackground(entry.buffer, "amazon");
          resultKey = `batch/${userId}/${batchId}/${item.id}.jpg`;
          await uploadFile(resultKey, fixed.buffer, "image/jpeg");
          report = await checkAmazonMainImage(fixed.buffer, {
            category,
            imageHash,
            archiveHashes,
            knownHashes,
            skipStoreDuplicate: true,
          });
        }

        if (!report.passed && creditPerItem > 0) {
          await refundCredits(userId, creditPerItem, `批量修复未过审退还 · ${item.fileName}`, batchId);
        } else if (report.passed && creditPerItem > 0) {
          creditsUsed += creditPerItem;
        }

        await saveComplianceRecord({
          userId,
          report,
          recordType: RecordType.FIX,
          asin,
          fileName: item.fileName,
          sourceKey,
          resultKey,
          perceptualHash: imageHash,
        });
      }

      const passed = report.passed;
      if (passed) passedItems++;
      else failedItems++;

      await prisma.batchItem.update({
        where: { id: item.id },
        data: {
          status: passed ? ImageStatus.COMPLETED : ImageStatus.FAILED,
          reportJson: JSON.stringify(report),
          resultKey,
          passed,
          riskScore: report.suppressionRisk.score,
          error: passed ? null : "存在不合规项",
        },
      });
    } catch (err) {
      failedItems++;
      if (creditPerItem > 0) {
        try {
          await refundCredits(userId, creditPerItem, `批量处理失败退还 · ${item.fileName}`, batchId);
        } catch {
          /* ignore refund errors */
        }
      }

      await prisma.batchItem.update({
        where: { id: item.id },
        data: {
          status: ImageStatus.FAILED,
          error: err instanceof Error ? err.message : "处理失败",
          passed: false,
        },
      });
    }

    await prisma.batchJob.update({
      where: { id: batchId },
      data: {
        processedItems: i + 1,
        passedItems,
        failedItems,
        creditsUsed,
      },
    });
  }

  await prisma.batchJob.update({
    where: { id: batchId },
    data: {
      status: BatchStatus.COMPLETED,
      processedItems: items.length,
      passedItems,
      failedItems,
      creditsUsed,
      completedAt: new Date(),
    },
  });
}

export function resultUrlForItem(resultKey: string | null | undefined): string | null {
  if (!resultKey) return null;
  return getPublicUrl(resultKey);
}

export function exportFilenameForItem(
  fileName: string,
  asin: string | null | undefined,
  mode: string
): string {
  if (mode === BatchMode.FIX_MULTI) {
    return buildExportFilename("amazon", asin ?? undefined);
  }
  return asin ? buildExportFilename("amazon", asin) : fileName.replace(/\.[^.]+$/, ".MAIN.jpg");
}

export { PLATFORM_EXPORT };
