import sharp from "sharp";
import type { ComplianceItem } from "./types";

export async function checkSrgbProfile(buffer: Buffer): Promise<ComplianceItem> {
  try {
    const meta = await sharp(buffer).metadata();
    const space = meta.space ?? "unknown";
    const hasProfile = Boolean(meta.icc || meta.exif);

    if (space === "srgb" || space === "rgb") {
      return {
        id: "srgb-profile",
        label: "sRGB 色彩空间",
        status: "pass",
        detail: `色彩空间 ${space}${hasProfile ? "，含 ICC 配置" : ""}`,
        weight: 6,
      };
    }

    if (space === "cmyk") {
      return {
        id: "srgb-profile",
        label: "sRGB 色彩空间",
        status: "fail",
        detail: "检测到 CMYK 色彩空间，Amazon 要求 sRGB",
        suggestion: "导出为 sRGB JPEG 后重新上传",
        weight: 6,
      };
    }

    return {
      id: "srgb-profile",
      label: "sRGB 色彩空间",
      status: "warning",
      detail: `色彩空间 ${space}，建议确认已转为 sRGB`,
      suggestion: "使用 Photoshop/稿定导出 sRGB JPEG",
      weight: 6,
    };
  } catch {
    return {
      id: "srgb-profile",
      label: "sRGB 色彩空间",
      status: "warning",
      detail: "无法读取色彩配置，请人工确认 sRGB",
      weight: 6,
    };
  }
}
