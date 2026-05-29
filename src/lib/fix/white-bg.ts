import sharp from "sharp";
import { hasRemoveBgApi, removeBackgroundWithApi } from "./remove-bg";
import {
  compositeWhiteBackground,
  PLATFORM_EXPORT,
  type ExportPlatform,
} from "./export";

const WHITE_THRESHOLD = 248;
const ANALYSIS_SIZE = 800;

export type FixMethod = "removebg" | "sharp" | "resize";

function isWhitePixel(r: number, g: number, b: number): boolean {
  return r >= WHITE_THRESHOLD && g >= WHITE_THRESHOLD && b >= WHITE_THRESHOLD;
}

/** 已是 Amazon 风格白底主图时，跳过抠图，仅裁边 + 放大到目标尺寸 */
export async function isAlreadyWhiteBackground(input: Buffer): Promise<boolean> {
  const meta = await sharp(input).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width === 0 || height === 0) return false;

  const longEdge = Math.max(width, height);
  const scale = Math.min(1, ANALYSIS_SIZE / longEdge);
  const analysisWidth = Math.max(1, Math.round(width * scale));
  const analysisHeight = Math.max(1, Math.round(height * scale));
  const cornerSize = Math.max(
    8,
    Math.round(Math.min(analysisWidth, analysisHeight) * 0.08)
  );

  const { data } = await sharp(input)
    .resize(analysisWidth, analysisHeight, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const corners = [
    [0, 0],
    [analysisWidth - cornerSize, 0],
    [0, analysisHeight - cornerSize],
    [analysisWidth - cornerSize, analysisHeight - cornerSize],
  ];

  let total = 0;
  let white = 0;
  for (const [startX, startY] of corners) {
    for (let y = startY; y < startY + cornerSize; y++) {
      for (let x = startX; x < startX + cornerSize; x++) {
        const idx = (y * analysisWidth + x) * 3;
        total++;
        if (isWhitePixel(data[idx], data[idx + 1], data[idx + 2])) white++;
      }
    }
  }

  return total > 0 && white / total >= 0.95;
}

async function resizeExistingWhiteMainImage(
  input: Buffer,
  outputSize: number
): Promise<Buffer> {
  const flattened = await sharp(input)
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .png()
    .toBuffer();
  return compositeWhiteBackground(flattened, outputSize);
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

async function removeBackgroundWithSharp(input: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  const cornerSize = Math.max(8, Math.round(Math.min(width, height) * 0.06));

  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let samples = 0;

  const corners = [
    [0, 0],
    [width - cornerSize, 0],
    [0, height - cornerSize],
    [width - cornerSize, height - cornerSize],
  ];

  for (const [sx, sy] of corners) {
    for (let y = sy; y < sy + cornerSize; y++) {
      for (let x = sx; x < sx + cornerSize; x++) {
        const i = (y * width + x) * 4;
        bgR += data[i];
        bgG += data[i + 1];
        bgB += data[i + 2];
        samples++;
      }
    }
  }

  bgR /= samples;
  bgG /= samples;
  bgB /= samples;

  const threshold = 42;
  const out = Buffer.from(data);

  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    const dist = colorDistance(
      out[idx],
      out[idx + 1],
      out[idx + 2],
      bgR,
      bgG,
      bgB
    );
    if (dist <= threshold) {
      out[idx + 3] = 0;
    }
  }

  return sharp(out, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

export async function extractProductPng(
  input: Buffer
): Promise<{ png: Buffer; method: "removebg" | "sharp" }> {
  if (hasRemoveBgApi()) {
    try {
      const png = await removeBackgroundWithApi(input);
      return { png, method: "removebg" };
    } catch (err) {
      console.warn("[fix] Remove.bg failed, falling back to Sharp:", err);
    }
  }
  const png = await removeBackgroundWithSharp(input);
  return { png, method: "sharp" };
}

export interface FixResult {
  buffer: Buffer;
  width: number;
  height: number;
  method: FixMethod;
  platform: ExportPlatform;
}

export async function fixWhiteBackground(
  input: Buffer,
  platform: ExportPlatform = "amazon"
): Promise<FixResult> {
  const size = PLATFORM_EXPORT[platform].width;

  if (await isAlreadyWhiteBackground(input)) {
    const buffer = await resizeExistingWhiteMainImage(input, size);
    return { buffer, width: size, height: size, method: "resize", platform };
  }

  const { png, method } = await extractProductPng(input);
  const buffer = await compositeWhiteBackground(png, size);

  return {
    buffer,
    width: size,
    height: size,
    method,
    platform,
  };
}

export async function fixMultiPlatform(
  input: Buffer,
  platforms: ExportPlatform[] = ["amazon", "tts"]
): Promise<{ results: FixResult[]; method: FixMethod }> {
  const alreadyWhite = await isAlreadyWhiteBackground(input);
  const results: FixResult[] = [];
  let method: FixMethod = "sharp";

  if (alreadyWhite) {
    method = "resize";
    for (const platform of platforms) {
      const size = PLATFORM_EXPORT[platform].width;
      const buffer = await resizeExistingWhiteMainImage(input, size);
      results.push({
        buffer,
        width: size,
        height: size,
        method,
        platform,
      });
    }
    return { results, method };
  }

  const { png, method: extractMethod } = await extractProductPng(input);
  method = extractMethod;

  for (const platform of platforms) {
    const size = PLATFORM_EXPORT[platform].width;
    const buffer = await compositeWhiteBackground(png, size);
    results.push({
      buffer,
      width: size,
      height: size,
      method,
      platform,
    });
  }

  return { results, method };
}
