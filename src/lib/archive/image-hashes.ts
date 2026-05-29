import { computeDHash } from "@/lib/compliance/compare";
import { prisma } from "@/lib/prisma";

export async function computeImageHash(buffer: Buffer): Promise<string> {
  return computeDHash(buffer);
}

export async function getUserArchiveHashes(userId: string) {
  const records = await prisma.complianceRecord.findMany({
    where: { userId, perceptualHash: { not: null } },
    select: { perceptualHash: true, asin: true, fileName: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return records
    .filter((r): r is typeof r & { perceptualHash: string } => Boolean(r.perceptualHash))
    .map((r) => ({
      hash: r.perceptualHash,
      asin: r.asin,
      fileName: r.fileName,
    }));
}
