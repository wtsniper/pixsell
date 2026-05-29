import sharp from "sharp";
import type { ComplianceItem } from "./types";

const WHITE = 248;
const MIN_BLOB_RATIO = 0.04;

function isWhite(r: number, g: number, b: number) {
  return r >= WHITE && g >= WHITE && b >= WHITE;
}

/** 检测主图是否含多个独立产品块（赠品/组合图常见 suppress 原因） */
export async function detectMultiProduct(buffer: Buffer): Promise<ComplianceItem> {
  const size = 200;
  const { data, info } = await sharp(buffer)
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const visited = new Uint8Array(w * h);
  const blobs: number[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      const p = idx * 3;
      if (isWhite(data[p], data[p + 1], data[p + 2])) continue;

      let count = 0;
      const stack: [number, number][] = [[x, y]];
      visited[idx] = 1;

      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        count++;
        for (const [nx, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ] as const) {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (visited[ni]) continue;
          const np = ni * 3;
          if (isWhite(data[np], data[np + 1], data[np + 2])) continue;
          visited[ni] = 1;
          stack.push([nx, ny]);
        }
      }

      const ratio = count / (w * h);
      if (ratio >= MIN_BLOB_RATIO) blobs.push(ratio);
    }
  }

  blobs.sort((a, b) => b - a);

  if (blobs.length >= 3) {
    return {
      id: "multi-product",
      label: "多产品/赠品组合",
      status: "fail",
      detail: `检测到 ${blobs.length} 个独立产品区域，主图应只展示在售 SKU`,
      suggestion: "移除赠品/配件，或将其移至副图；主图仅保留核心产品",
      weight: 16,
    };
  }

  if (blobs.length === 2 && blobs[1] >= MIN_BLOB_RATIO * 1.2) {
    return {
      id: "multi-product",
      label: "多产品/赠品组合",
      status: "warning",
      detail: "检测到 2 个较明显的独立产品区域",
      suggestion: "确认主图未包含未售卖的配件/赠品，避免 Amazon 以误导性主图处理",
      weight: 16,
    };
  }

  return {
    id: "multi-product",
    label: "多产品/赠品组合",
    status: "pass",
    detail: "未检测到明显的多产品组合",
    weight: 16,
  };
}
