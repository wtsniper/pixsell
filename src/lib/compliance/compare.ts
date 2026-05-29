import sharp from "sharp";
import type { CompareResult, ComplianceItem } from "./types";

async function analyzeMetrics(buffer: Buffer) {
  const { data, info } = await sharp(buffer)
    .resize(400, 400, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let productPixels = 0;
  let totalBrightness = 0;
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = (y * info.width + x) * 3;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const brightness = (r + g + b) / 3;
      totalBrightness += brightness;

      if (r >= 248 && g >= 248 && b >= 248) continue;
      productPixels++;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  const total = info.width * info.height;
  const occupancy =
    productPixels > 0
      ? ((maxX - minX + 1) * (maxY - minY + 1)) / total
      : 0;
  const avgBrightness = total > 0 ? totalBrightness / total : 0;

  return { occupancy, avgBrightness };
}

export async function computeDHash(buffer: Buffer): Promise<string> {
  const size = 9;
  const { data, info } = await sharp(buffer)
    .resize(size, size, { fit: "fill" })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let hash = "";
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const left = data[y * info.width + x];
      const right = data[y * info.width + x + 1];
      hash += left < right ? "1" : "0";
    }
  }
  return hash;
}

export function hammingDistance(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  let dist = 0;
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) dist++;
  }
  return dist + Math.abs(a.length - b.length);
}

export async function compareWithReference(
  buffer: Buffer,
  referenceBuffer: Buffer
): Promise<{ item: ComplianceItem; compare: CompareResult }> {
  const [main, ref] = await Promise.all([
    analyzeMetrics(buffer),
    analyzeMetrics(referenceBuffer),
  ]);
  const [hashMain, hashRef] = await Promise.all([
    computeDHash(buffer),
    computeDHash(referenceBuffer),
  ]);

  const dist = hammingDistance(hashMain, hashRef);
  const maxBits = Math.max(hashMain.length, hashRef.length, 1);
  const similarity = Math.round((1 - dist / maxBits) * 100);
  const occupancyDelta = Math.abs(main.occupancy - ref.occupancy);
  const brightnessDelta = Math.abs(main.avgBrightness - ref.avgBrightness);

  let status: CompareResult["status"] = "pass";
  let detail = `与参考图相似度 ${similarity}%，占比差 ${Math.round(occupancyDelta * 100)}%`;

  if (similarity >= 92) {
    status = "fail";
    detail = `与竞品参考图相似度过高（${similarity}%），存在侵权风险`;
  } else if (similarity >= 80 || occupancyDelta > 0.15) {
    status = "warning";
    detail = `与参考图较相似（${similarity}%），请确认非直接抄袭竞品主图`;
  }

  const compare: CompareResult = {
    similarity,
    occupancyDelta: Math.round(occupancyDelta * 100) / 100,
    brightnessDelta: Math.round(brightnessDelta),
    status,
    detail,
  };

  const item: ComplianceItem = {
    id: "competitor-compare",
    label: "竞品主图对比",
    status,
    detail,
    suggestion:
      status === "fail"
        ? "建议重新拍摄或做差异化构图，避免侵权投诉"
        : "可与参考图在占比/角度上进一步差异化",
    weight: 12,
  };

  return { item, compare };
}

export async function checkInfringementSimilarity(
  buffer: Buffer,
  knownHashes: string[]
): Promise<ComplianceItem | null> {
  if (knownHashes.length === 0) return null;

  const hash = await computeDHash(buffer);
  let bestSim = 0;

  for (const known of knownHashes) {
    const dist = hammingDistance(hash, known);
    const maxBits = Math.max(hash.length, known.length, 1);
    const sim = Math.round((1 - dist / maxBits) * 100);
    if (sim > bestSim) bestSim = sim;
  }

  if (bestSim < 85) return null;

  return {
    id: "infringement-similarity",
    label: "侵权图相似度",
    status: bestSim >= 95 ? "fail" : "warning",
    detail: `与图库已知侵权样本相似度 ${bestSim}%`,
    suggestion: "主图与已知侵权案例高度相似，建议更换素材",
    weight: 20,
  };
}

/** 多店铺货：与本人历史主图过于相似时预警 */
export function checkStoreDuplicate(
  hash: string,
  archive: Array<{ hash: string; asin: string | null; fileName: string | null }>
): ComplianceItem | null {
  let bestSim = 0;
  let match: (typeof archive)[0] | null = null;

  for (const row of archive) {
    if (row.hash === hash) continue;
    const dist = hammingDistance(hash, row.hash);
    const maxBits = Math.max(hash.length, row.hash.length, 1);
    const sim = Math.round((1 - dist / maxBits) * 100);
    if (sim > bestSim) {
      bestSim = sim;
      match = row;
    }
  }

  if (bestSim < 88 || !match) return null;

  const ref = match.asin ?? match.fileName ?? "历史记录";

  return {
    id: "store-duplicate",
    label: "多店重复主图",
    status: bestSim >= 96 ? "fail" : "warning",
    detail: `与您的历史主图（${ref}）相似度 ${bestSim}%`,
    suggestion:
      bestSim >= 96
        ? "多店铺使用几乎相同主图易被关联，请用「矩阵裂变」生成差异化变体"
        : "建议微调角度/占比后再用于其他店铺",
    weight: 14,
  };
}
