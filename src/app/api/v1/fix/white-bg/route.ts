import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/api/auth";
import { deductCredits, refundCredits, FIX_COST } from "@/lib/credits";
import { fixWhiteBackground } from "@/lib/fix/white-bg";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import { isExportAllowed } from "@/lib/compliance/gate";
import { TransactionType, ImageStatus } from "@/lib/constants";
import { uploadFile, getPublicUrl } from "@/lib/storage";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const category = parseCategory(formData.get("category")?.toString());

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "file required" }, { status: 400 });
    }

    const input = Buffer.from(await file.arrayBuffer());
    await deductCredits(auth.userId, FIX_COST, TransactionType.FIX_IMAGE, "API 白底修复");

    const fixed = await fixWhiteBackground(input, "amazon");
    const compliance = await checkAmazonMainImage(fixed.buffer, { category });

    if (!compliance.passed) {
      await refundCredits(auth.userId, FIX_COST, "API 修复未过审退还");
    }

    if (!isExportAllowed(compliance)) {
      return NextResponse.json(
        { error: "修复后仍未达导出门禁", compliance, exportAllowed: false },
        { status: 422 }
      );
    }

    const key = `api/${auth.userId}/${Date.now()}.jpg`;
    await uploadFile(key, fixed.buffer, "image/jpeg");

    await prisma.processedImage.create({
      data: {
        userId: auth.userId,
        status: ImageStatus.COMPLETED,
        sourceKey: key,
        resultKey: key,
        category,
        creditsUsed: compliance.passed ? FIX_COST : 0,
        width: fixed.width,
        height: fixed.height,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({
      url: getPublicUrl(key),
      width: fixed.width,
      height: fixed.height,
      compliance,
      exportAllowed: true,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return NextResponse.json({ error: "insufficient credits" }, { status: 402 });
    }
    console.error("[v1/fix]", error);
    return NextResponse.json({ error: "fix failed" }, { status: 500 });
  }
}
