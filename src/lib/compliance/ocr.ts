import sharp from "sharp";
import { createWorker } from "tesseract.js";
import type { ComplianceItem } from "./types";

const BADGE_KEYWORDS = [
  "amazon's choice",
  "amazon choice",
  "best seller",
  "bestseller",
  "#1",
  "sale",
  "% off",
  "free shipping",
  "warranty",
  "guarantee",
  "limited time",
  "hot deal",
  "new arrival",
  "包邮",
  "促销",
  "特价",
  "热卖",
];

const CHINESE_REGEX = /[\u4e00-\u9fff]/;

let workerPromise: ReturnType<typeof createWorker> | null = null;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker("eng+chi_sim", 1, {
      logger: () => {},
    });
  }
  return workerPromise;
}

export interface OcrResult {
  text: string;
  items: ComplianceItem[];
}

export async function analyzeTextContent(buffer: Buffer): Promise<OcrResult> {
  const items: ComplianceItem[] = [];

  try {
    const ocrBuffer = await sharp(buffer)
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();

    const worker = await getWorker();
    const {
      data: { text, confidence },
    } = await worker.recognize(ocrBuffer);

    const normalized = text.replace(/\s+/g, " ").trim();
    const lower = normalized.toLowerCase();

    if (!normalized || confidence < 35) {
      items.push({
        id: "text-watermark",
        label: "文字/水印",
        status: "pass",
        detail: "未检测到明显文字内容",
        weight: 25,
      });
      return { text: normalized, items };
    }

    const hasChinese = CHINESE_REGEX.test(normalized);
    if (hasChinese) {
      items.push({
        id: "chinese-text",
        label: "中文文字",
        status: "fail",
        detail: `检测到中文：「${normalized.slice(0, 40)}${normalized.length > 40 ? "…" : ""}」`,
        suggestion: "Amazon 主图禁止任何文字，请移除或使用修复功能",
        weight: 18,
      });
    }

    const matchedBadge = BADGE_KEYWORDS.find((kw) => lower.includes(kw));
    if (matchedBadge) {
      items.push({
        id: "badge-keywords",
        label: "促销/徽章文字",
        status: "fail",
        detail: `检测到疑似违规文案「${matchedBadge}」`,
        suggestion: "主图禁止促销语、Amazon 徽章等文字",
        weight: 20,
      });
    }

    const wordCount = normalized.split(/\s+/).filter(Boolean).length;
    if (wordCount >= 2 || normalized.length >= 8) {
      items.push({
        id: "text-watermark",
        label: "文字/水印",
        status: "fail",
        detail: `检测到文字：「${normalized.slice(0, 50)}${normalized.length > 50 ? "…" : ""}」`,
        suggestion: "Amazon 主图不允许任何文字、Logo、水印",
        weight: 25,
      });
    } else {
      items.push({
        id: "text-watermark",
        label: "文字/水印",
        status: "warning",
        detail: `检测到少量字符「${normalized}」，请人工确认`,
        weight: 25,
      });
    }

    return { text: normalized, items };
  } catch (err) {
    console.warn("[ocr] failed:", err);
    items.push({
      id: "text-watermark",
      label: "文字/水印",
      status: "warning",
      detail: "OCR 暂不可用，请人工确认无文字/水印",
      weight: 25,
    });
    return { text: "", items };
  }
}
