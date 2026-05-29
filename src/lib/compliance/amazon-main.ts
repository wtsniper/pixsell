import sharp from "sharp";
import type { ComplianceItem, ComplianceReport, ProductCategory } from "./types";
import { getCategoryChecks, parseCategory } from "./categories";
import { computeSuppressionRisk } from "./risk-score";
import { analyzeTextContent } from "./ocr";
import { detectFakeBadges } from "./badge-detect";
import { checkSrgbProfile } from "./srgb";
import { detectQrCode } from "./qrcode";
import { compareWithReference, checkInfringementSimilarity, checkStoreDuplicate } from "./compare";
import { detectMultiProduct } from "./multi-product";
import { evaluatePlatformReadiness } from "./platform-readiness";
import { buildActionPlan } from "./action-plan";
import { evaluateExportGate } from "./gate";
import { getActiveRuleVersion } from "@/lib/rules/version";
import { getCategoryBenchmark } from "@/lib/stats/category-rates";

const WHITE_THRESHOLD = 248;
const MIN_LONG_EDGE = 1000;
const MIN_OCCUPANCY = 0.85;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ANALYSIS_SIZE = 800;
const CORNER_RATIO = 0.08;

function isWhitePixel(r: number, g: number, b: number): boolean {
  return r >= WHITE_THRESHOLD && g >= WHITE_THRESHOLD && b >= WHITE_THRESHOLD;
}

function sampleCornerWhite(
  data: Buffer,
  width: number,
  height: number,
  cornerSize: number
): { whiteRatio: number } {
  const corners = [
    [0, 0],
    [width - cornerSize, 0],
    [0, height - cornerSize],
    [width - cornerSize, height - cornerSize],
  ];

  let total = 0;
  let white = 0;

  for (const [startX, startY] of corners) {
    for (let y = startY; y < startY + cornerSize; y++) {
      for (let x = startX; x < startX + cornerSize; x++) {
        const idx = (y * width + x) * 3;
        total++;
        if (isWhitePixel(data[idx], data[idx + 1], data[idx + 2])) white++;
      }
    }
  }

  return { whiteRatio: total > 0 ? white / total : 0 };
}

function sampleBorderWhite(
  data: Buffer,
  width: number,
  height: number,
  borderBand: number
): number {
  let borderTotal = 0;
  let borderWhite = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const onBorder =
        x < borderBand ||
        x >= width - borderBand ||
        y < borderBand ||
        y >= height - borderBand;
      if (!onBorder) continue;
      const idx = (y * width + x) * 3;
      borderTotal++;
      if (isWhitePixel(data[idx], data[idx + 1], data[idx + 2])) borderWhite++;
    }
  }

  return borderTotal > 0 ? borderWhite / borderTotal : 0;
}

function makeItem(
  id: string,
  label: string,
  status: ComplianceItem["status"],
  detail: string,
  suggestion?: string,
  weight?: number
): ComplianceItem {
  return { id, label, status, detail, suggestion, weight };
}

function scoreFromItems(items: ComplianceItem[]): number {
  if (items.length === 0) return 0;
  const weights = { pass: 1, warning: 0.5, fail: 0 };
  const total = items.reduce((sum, item) => sum + weights[item.status], 0);
  return Math.round((total / items.length) * 100);
}

export interface CheckOptions {
  category?: ProductCategory | string;
  skipOcr?: boolean;
  skipStoreDuplicate?: boolean;
  referenceBuffer?: Buffer;
  knownHashes?: string[];
  imageHash?: string;
  archiveHashes?: Array<{ hash: string; asin: string | null; fileName: string | null }>;
}

export async function checkAmazonMainImage(
  buffer: Buffer,
  options?: CheckOptions
): Promise<ComplianceReport> {
  const category = parseCategory(options?.category);
  const meta = await sharp(buffer).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const format = (meta.format ?? "unknown").toUpperCase();

  const items: ComplianceItem[] = [];

  if (buffer.length > MAX_FILE_BYTES) {
    items.push(
      makeItem(
        "file-size",
        "文件大小",
        "fail",
        `${(buffer.length / 1024 / 1024).toFixed(1)} MB，超过 20 MB 上限`,
        "请压缩图片后重新上传",
        5
      )
    );
  } else {
    items.push(
      makeItem(
        "file-size",
        "文件大小",
        "pass",
        `${(buffer.length / 1024 / 1024).toFixed(2)} MB，符合要求`,
        undefined,
        5
      )
    );
  }

  const allowedFormats = ["JPEG", "JPG", "PNG", "WEBP"];
  if (!allowedFormats.includes(format)) {
    items.push(
      makeItem(
        "format",
        "图片格式",
        "fail",
        `当前格式 ${format}，Amazon 主图建议 JPEG 或 PNG`,
        "导出为 JPEG 后重新上传",
        8
      )
    );
  } else {
    items.push(
      makeItem("format", "图片格式", "pass", `${format} 格式可用`, undefined, 8)
    );
  }

  const longEdge = Math.max(width, height);
  if (longEdge < MIN_LONG_EDGE) {
    items.push(
      makeItem(
        "dimensions",
        "图片尺寸",
        "fail",
        `${width}×${height}px，长边不足 ${MIN_LONG_EDGE}px`,
        "请从卖家后台导出高清原图（建议 2000×2000）",
        15
      )
    );
  } else if (width !== height) {
    items.push(
      makeItem(
        "dimensions",
        "图片尺寸",
        "warning",
        `${width}×${height}px，Amazon 主图建议 1:1 正方形`,
        "建议使用 2000×2000px 正方形",
        15
      )
    );
  } else if (longEdge < 1600) {
    items.push(
      makeItem(
        "dimensions",
        "图片尺寸",
        "warning",
        `${width}×${height}px，低于 1600px 可能无法启用移动端缩放`,
        "建议导出 2000×2000px 以获得更好转化",
        15
      )
    );
  } else {
    items.push(
      makeItem(
        "dimensions",
        "图片尺寸",
        "pass",
        `${width}×${height}px，尺寸符合要求`,
        undefined,
        15
      )
    );
  }

  const scale = Math.min(1, ANALYSIS_SIZE / Math.max(longEdge, 1));
  const analysisWidth = Math.max(1, Math.round(width * scale));
  const analysisHeight = Math.max(1, Math.round(height * scale));

  const { data } = await sharp(buffer)
    .resize(analysisWidth, analysisHeight, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const borderBand = Math.max(2, Math.round(Math.min(analysisWidth, analysisHeight) * 0.05));
  const cornerSize = Math.max(
    8,
    Math.round(Math.min(analysisWidth, analysisHeight) * CORNER_RATIO)
  );

  let productPixels = 0;
  let minX = analysisWidth;
  let minY = analysisHeight;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < analysisHeight; y++) {
    for (let x = 0; x < analysisWidth; x++) {
      const idx = (y * analysisWidth + x) * 3;
      const white = isWhitePixel(data[idx], data[idx + 1], data[idx + 2]);
      if (!white) {
        productPixels++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cornerStats = sampleCornerWhite(data, analysisWidth, analysisHeight, cornerSize);
  const borderWhiteRatio = sampleBorderWhite(data, analysisWidth, analysisHeight, borderBand);

  if (cornerStats.whiteRatio >= 0.95) {
    items.push(
      makeItem(
        "background",
        "纯白背景",
        "pass",
        `四角 ${Math.round(cornerStats.whiteRatio * 100)}% 为白色 (RGB≥${WHITE_THRESHOLD})`,
        undefined,
        22
      )
    );
  } else if (cornerStats.whiteRatio >= 0.85 || borderWhiteRatio >= 0.85) {
    items.push(
      makeItem(
        "background",
        "纯白背景",
        "warning",
        `四角 ${Math.round(cornerStats.whiteRatio * 100)}% 为纯白，可能存在灰底`,
        "背景需 RGB(255,255,255)，可使用一键修复",
        22
      )
    );
  } else {
    items.push(
      makeItem(
        "background",
        "纯白背景",
        "fail",
        `四角仅 ${Math.round(cornerStats.whiteRatio * 100)}% 为白色，不符合 Amazon 白底要求`,
        "请使用一键修复或替换为纯白背景",
        22
      )
    );
  }

  if (productPixels === 0) {
    items.push(
      makeItem(
        "occupancy",
        "产品占比",
        "fail",
        "未检测到产品主体",
        "请确认上传的是含产品的主图",
        15
      )
    );
  } else {
    const bboxW = maxX - minX + 1;
    const bboxH = maxY - minY + 1;
    const bboxArea = bboxW * bboxH;
    const isSquareCanvas = width === height;
    // Amazon 主图为正方形时看最长边占比；非正方形源图（如 CDN 缩略图）看 bbox 面积
    const occupancy = isSquareCanvas
      ? Math.max(bboxW / analysisWidth, bboxH / analysisHeight)
      : bboxArea / (analysisWidth * analysisHeight);

    if (occupancy >= MIN_OCCUPANCY) {
      items.push(
        makeItem(
          "occupancy",
          "产品占比",
          "pass",
          `产品约占画面 ${Math.round(occupancy * 100)}%（要求≥85%）`,
          undefined,
          15
        )
      );
    } else if (occupancy >= 0.7) {
      items.push(
        makeItem(
          "occupancy",
          "产品占比",
          "warning",
          `产品约占 ${Math.round(occupancy * 100)}%，略低于 85%`,
          "放大产品或裁剪留白",
          15
        )
      );
    } else {
      items.push(
        makeItem(
          "occupancy",
          "产品占比",
          "fail",
          `产品仅占 ${Math.round(occupancy * 100)}%，低于 Amazon 要求`,
          "产品太小，请放大主体",
          15
        )
      );
    }
  }

  let ocrText = "";
  if (!options?.skipOcr) {
    const ocr = await analyzeTextContent(buffer);
    ocrText = ocr.text;
    items.push(...ocr.items);
  }

  const badgeItems = await detectFakeBadges(buffer);
  items.push(...badgeItems);

  items.push(await checkSrgbProfile(buffer));
  items.push(await detectQrCode(buffer));
  items.push(await detectMultiProduct(buffer));

  let compareResult: import("./types").CompareResult | undefined;
  if (options?.referenceBuffer) {
    const { item, compare } = await compareWithReference(buffer, options.referenceBuffer);
    items.push(item);
    compareResult = compare;
  }

  if (options?.knownHashes?.length) {
    const infrItem = await checkInfringementSimilarity(buffer, options.knownHashes);
    if (infrItem) items.push(infrItem);
  }

  if (
    !options?.skipStoreDuplicate &&
    options?.imageHash &&
    options?.archiveHashes?.length
  ) {
    const dupItem = checkStoreDuplicate(options.imageHash, options.archiveHashes);
    if (dupItem) items.push(dupItem);
  }

  items.push(...getCategoryChecks(category));

  const passed = !items.some((item) => item.status === "fail");
  const suppressionRisk = computeSuppressionRisk(items);
  const exportGate = evaluateExportGate({
    platform: "amazon",
    imageType: "main",
    category,
    passed,
    score: scoreFromItems(items),
    suppressionRisk,
    exportGate: { allowed: false, riskThreshold: 50 },
    ruleVersion: getActiveRuleVersion(),
    width,
    height,
    format,
    items,
    checkedAt: new Date().toISOString(),
  });
  const categoryBenchmark = await getCategoryBenchmark(category, suppressionRisk.score);
  const platformReadiness = evaluatePlatformReadiness({
    platform: "amazon",
    imageType: "main",
    category,
    passed,
    score: scoreFromItems(items),
    suppressionRisk,
    exportGate,
    ruleVersion: getActiveRuleVersion(),
    width,
    height,
    format,
    items,
    checkedAt: new Date().toISOString(),
  });
  const actionPlan = buildActionPlan({
    platform: "amazon",
    imageType: "main",
    category,
    passed,
    score: scoreFromItems(items),
    suppressionRisk,
    exportGate,
    ruleVersion: getActiveRuleVersion(),
    width,
    height,
    format,
    items,
    platformReadiness,
    checkedAt: new Date().toISOString(),
  });

  return {
    platform: "amazon",
    imageType: "main",
    category,
    passed,
    score: scoreFromItems(items),
    suppressionRisk,
    exportGate,
    ruleVersion: getActiveRuleVersion(),
    width,
    height,
    format,
    items,
    ocrText: ocrText || undefined,
    categoryBenchmark,
    compareResult,
    platformReadiness,
    actionPlan,
    checkedAt: new Date().toISOString(),
  };
}
