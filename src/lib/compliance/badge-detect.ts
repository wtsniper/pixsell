import sharp from "sharp";
import type { ComplianceItem } from "./types";

const AMAZON_ORANGE = { r: 255, g: 153, b: 0 };
const ORANGE_TOLERANCE = 55;
const BADGE_REGION_RATIO = 0.22;

function colorDistance(
  r: number,
  g: number,
  b: number,
  tr: number,
  tg: number,
  tb: number
): number {
  return Math.sqrt((r - tr) ** 2 + (g - tg) ** 2 + (b - tb) ** 2);
}

function isAmazonOrange(r: number, g: number, b: number): boolean {
  return (
    colorDistance(r, g, b, AMAZON_ORANGE.r, AMAZON_ORANGE.g, AMAZON_ORANGE.b) <
      ORANGE_TOLERANCE && r > 180 && g > 80 && b < 120
  );
}

export async function detectFakeBadges(buffer: Buffer): Promise<ComplianceItem[]> {
  const items: ComplianceItem[] = [];

  try {
    const meta = await sharp(buffer).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    if (width < 100 || height < 100) return items;

    const analysisSize = 600;
    const scale = analysisSize / Math.max(width, height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    const { data } = await sharp(buffer)
      .resize(w, h, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const regions = [
      { name: "左上角", x0: 0, y0: 0 },
      { name: "右上角", x0: w - Math.round(w * BADGE_REGION_RATIO), y0: 0 },
    ];

    for (const region of regions) {
      const rw = Math.round(w * BADGE_REGION_RATIO);
      const rh = Math.round(h * BADGE_REGION_RATIO);
      let orange = 0;
      let total = 0;

      for (let y = region.y0; y < region.y0 + rh && y < h; y++) {
        for (let x = region.x0; x < region.x0 + rw && x < w; x++) {
          const idx = (y * w + x) * 3;
          total++;
          if (isAmazonOrange(data[idx], data[idx + 1], data[idx + 2])) orange++;
        }
      }

      const ratio = total > 0 ? orange / total : 0;
      if (ratio >= 0.08) {
        items.push({
          id: "fake-badge",
          label: "假 Amazon 徽章",
          status: "fail",
          detail: `${region.name}检测到 ${Math.round(ratio * 100)}% Amazon 橙色区域，疑似 Choice/Best Seller 贴纸`,
          suggestion: "主图禁止 Amazon 官方徽章或促销角标，请移除后重新上传",
          weight: 22,
        });
        break;
      } else if (ratio >= 0.04) {
        items.push({
          id: "fake-badge",
          label: "假 Amazon 徽章",
          status: "warning",
          detail: `${region.name}存在疑似促销色块（${Math.round(ratio * 100)}%），请人工确认`,
          weight: 22,
        });
      }
    }
  } catch (err) {
    console.warn("[badge-detect] failed:", err);
  }

  return items;
}
