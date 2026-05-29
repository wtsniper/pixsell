import { prisma } from "@/lib/prisma";
import type { CategoryBenchmark, ProductCategory } from "@/lib/compliance/types";
import { addInfringementFromFeedback } from "@/lib/compliance/infringement-library";

const DEFAULT_STATS: Record<ProductCategory, CategoryBenchmark> = {
  general: { rejectionRate: 8, sampleSize: 1200, topReasons: ["文字/水印", "纯白背景", "产品占比"] },
  shoes: { rejectionRate: 11, sampleSize: 450, topReasons: ["角度规范", "文字", "背景"] },
  apparel: { rejectionRate: 14, sampleSize: 680, topReasons: ["模特规范", "文字", "占比"] },
  electronics: { rejectionRate: 9, sampleSize: 520, topReasons: ["文字/认证", "背景", "尺寸"] },
};

export async function seedCategoryStatsIfEmpty() {
  const count = await prisma.categoryStats.count();
  if (count > 0) return;

  for (const [category, stats] of Object.entries(DEFAULT_STATS)) {
    await prisma.categoryStats.create({
      data: {
        category,
        rejectionRate: stats.rejectionRate,
        sampleSize: stats.sampleSize,
        topReasons: JSON.stringify(stats.topReasons),
      },
    });
  }
}

export async function getCategoryBenchmark(
  category: ProductCategory,
  userRiskScore?: number
): Promise<CategoryBenchmark> {
  await seedCategoryStatsIfEmpty();

  const row = await prisma.categoryStats.findUnique({ where: { category } });
  const base = row
    ? {
        rejectionRate: row.rejectionRate,
        sampleSize: row.sampleSize,
        topReasons: JSON.parse(row.topReasons) as string[],
      }
    : DEFAULT_STATS[category];

  let percentile: number | undefined;
  if (userRiskScore != null) {
    percentile = Math.max(5, Math.min(95, 100 - userRiskScore));
  }

  return { ...base, percentile };
}

export async function refreshCategoryStatsFromData() {
  const categories = ["general", "shoes", "apparel", "electronics"] as const;

  for (const category of categories) {
    const records = await prisma.complianceRecord.findMany({
      where: { category },
      select: { passed: true, riskScore: true },
      take: 5000,
    });

    if (records.length < 5) continue;

    const failed = records.filter((r) => !r.passed).length;
    const rejectionRate = Math.round((failed / records.length) * 1000) / 10;

    await prisma.categoryStats.upsert({
      where: { category },
      create: {
        category,
        rejectionRate,
        sampleSize: records.length,
        topReasons: JSON.stringify(DEFAULT_STATS[category].topReasons),
      },
      update: {
        rejectionRate,
        sampleSize: records.length,
      },
    });
  }
}

export async function processRejectionFeedback(feedbackId: string) {
  const fb = await prisma.rejectionFeedback.findUnique({ where: { id: feedbackId } });
  if (!fb) return;

  await prisma.rejectionFeedback.update({
    where: { id: feedbackId },
    data: { status: "REVIEWED" },
  });

  await addInfringementFromFeedback(feedbackId);
  await refreshCategoryStatsFromData();
}
