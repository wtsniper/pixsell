import sharp from "sharp";
import jsQR from "jsqr";
import type { ComplianceItem } from "./types";

export async function detectQrCode(buffer: Buffer): Promise<ComplianceItem> {
  try {
    const { data, info } = await sharp(buffer)
      .resize(800, 800, { fit: "inside", withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const imageData = {
      data: new Uint8ClampedArray(data),
      width: info.width,
      height: info.height,
    };

    const code = jsQR(imageData.data, imageData.width, imageData.height);
    if (code) {
      return {
        id: "qr-code",
        label: "二维码/条码",
        status: "fail",
        detail: `检测到二维码/条码：「${code.data.slice(0, 40)}」`,
        suggestion: "Amazon 主图禁止二维码、条形码",
        weight: 18,
      };
    }

    return {
      id: "qr-code",
      label: "二维码/条码",
      status: "pass",
      detail: "未检测到二维码或条形码",
      weight: 18,
    };
  } catch (err) {
    console.warn("[qrcode] failed:", err);
    return {
      id: "qr-code",
      label: "二维码/条码",
      status: "warning",
      detail: "QR 检测暂不可用，请人工确认",
      weight: 18,
    };
  }
}
