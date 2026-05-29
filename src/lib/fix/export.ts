import sharp from "sharp";

export const PLATFORM_EXPORT = {
  amazon: { width: 2000, height: 2000, label: "Amazon", suffix: "amazon-2000" },
  tts: { width: 800, height: 800, label: "TikTok Shop", suffix: "tts-800" },
} as const;

export type ExportPlatform = keyof typeof PLATFORM_EXPORT;

const WHITE = { r: 255, g: 255, b: 255 };
const TARGET_OCCUPANCY = 0.88;

export async function compositeWhiteBackground(
  productPng: Buffer,
  outputSize: number
): Promise<Buffer> {
  const trimmed = await sharp(productPng).trim().toBuffer({ resolveWithObject: true });
  const productW = trimmed.info.width;
  const productH = trimmed.info.height;

  const maxDim = Math.max(productW, productH);
  const targetDim = Math.round(outputSize * TARGET_OCCUPANCY);
  const scale = targetDim / maxDim;
  const scaledW = Math.round(productW * scale);
  const scaledH = Math.round(productH * scale);

  const scaledProduct = await sharp(trimmed.data)
    .resize(scaledW, scaledH, { fit: "inside" })
    .png()
    .toBuffer();

  const left = Math.round((outputSize - scaledW) / 2);
  const top = Math.round((outputSize - scaledH) / 2);

  return sharp({
    create: {
      width: outputSize,
      height: outputSize,
      channels: 3,
      background: WHITE,
    },
  })
    .composite([{ input: scaledProduct, left, top }])
    .jpeg({ quality: 92 })
    .toBuffer();
}

export function buildExportFilename(
  platform: ExportPlatform,
  asin?: string
): string {
  const spec = PLATFORM_EXPORT[platform];
  const base = asin?.trim() || "main";
  if (platform === "amazon" && asin?.trim()) {
    return `${asin.trim()}.MAIN.jpg`;
  }
  return `${base}-${spec.suffix}.jpg`;
}
