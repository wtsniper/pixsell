import { NextRequest, NextResponse } from "next/server";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import { uploadFile } from "@/lib/storage";

const BOT_TOKEN = process.env.WECHAT_BOT_TOKEN;

export async function POST(request: NextRequest) {
  const token = request.headers.get("x-wechat-token");
  if (BOT_TOKEN && token !== BOT_TOKEN) {
    return NextResponse.json({ error: "invalid token" }, { status: 401 });
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let buffer: Buffer;
    let category = "general";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      category = formData.get("category")?.toString() ?? "general";
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: "需要图片 file 字段" }, { status: 400 });
      }
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = await request.json();
      category = body.category ?? "general";
      if (body.imageUrl) {
        const res = await fetch(body.imageUrl);
        if (!res.ok) throw new Error("无法下载 imageUrl");
        buffer = Buffer.from(await res.arrayBuffer());
      } else if (body.imageBase64) {
        buffer = Buffer.from(body.imageBase64, "base64");
      } else {
        return NextResponse.json({ error: "需要 imageUrl 或 imageBase64" }, { status: 400 });
      }
    }

    const report = await checkAmazonMainImage(buffer, { category: parseCategory(category) });

    return NextResponse.json({
      msgtype: "text",
      summary: report.passed ? "✅ 基本合规" : "❌ 存在不合规项",
      riskScore: report.suppressionRisk.score,
      riskLabel: report.suppressionRisk.label,
      exportAllowed: report.exportGate.allowed,
      report,
    });
  } catch (error) {
    console.error("[bot/wechat]", error);
    return NextResponse.json({ error: "bot check failed" }, { status: 500 });
  }
}
