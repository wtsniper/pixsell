import sharp from "sharp";
import type { MatrixVariant } from "./types";

const VARIANTS = [
  { id: "v1", label: "标准", scale: 0.88, brightness: 1, saturation: 1, rotate: 0 },
  { id: "v2", label: "放大+5%", scale: 0.92, brightness: 1.03, saturation: 1.02, rotate: 0.5 },
  { id: "v3", label: "缩小+暖色", scale: 0.85, brightness: 1.05, saturation: 1.08, rotate: -0.5 },
  { id: "v4", label: "冷色+右偏", scale: 0.87, brightness: 0.98, saturation: 0.95, rotate: 1 },
  { id: "v5", label: "高对比", scale: 0.9, brightness: 1.02, saturation: 1.1, rotate: 0 },
];

export async function generateMatrixVariants(
  productPng: Buffer,
  outputSize = 2000
): Promise<MatrixVariant[]> {
  const trimmed = await sharp(productPng).trim().toBuffer({ resolveWithObject: true });
  const results: MatrixVariant[] = [];

  for (const v of VARIANTS) {
    const maxDim = Math.max(trimmed.info.width, trimmed.info.height);
    const targetDim = Math.round(outputSize * v.scale);
    const scale = targetDim / maxDim;
    const w = Math.round(trimmed.info.width * scale);
    const h = Math.round(trimmed.info.height * scale);

    let pipeline = sharp(trimmed.data)
      .resize(w, h, { fit: "inside" })
      .rotate(v.rotate, { background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .modulate({ brightness: v.brightness, saturation: v.saturation });

    const scaled = await pipeline.png().toBuffer();
    const meta = await sharp(scaled).metadata();
    const sw = meta.width ?? w;
    const sh = meta.height ?? h;
    const left = Math.round((outputSize - sw) / 2);
    const top = Math.round((outputSize - sh) / 2);

    const buffer = await sharp({
      create: {
        width: outputSize,
        height: outputSize,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .composite([{ input: scaled, left, top }])
      .jpeg({ quality: 92 })
      .toBuffer();

    results.push({
      id: v.id,
      label: v.label,
      buffer,
      transform: `${v.label} scale=${v.scale}`,
    });
  }

  return results;
}
