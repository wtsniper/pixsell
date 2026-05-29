import { NextRequest, NextResponse } from "next/server";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import { extractProductPng } from "@/lib/fix/white-bg";
import { generateMatrixVariants } from "@/lib/compliance/matrix";
import { uploadFile, getPublicUrl } from "@/lib/storage";
import { requireAuth } from "@/lib/auth";
import { deductCredits, refundCredits, FIX_COST } from "@/lib/credits";
import { TransactionType } from "@/lib/constants";

export async function POST(request: NextRequest) {
  const session = await requireAuth(request);
  if (session instanceof NextResponse) return session;

  const cost = FIX_COST * 2;
  let deducted = false;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const category = parseCategory(formData.get("category")?.toString());

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "请上传图片" }, { status: 400 });
    }

    await deductCredits(session.id, cost, TransactionType.FIX_IMAGE, "多店矩阵裂变");
    deducted = true;

    const input = Buffer.from(await file.arrayBuffer());
    const { png } = await extractProductPng(input);
    const variants = await generateMatrixVariants(png);

    const exports = [];
    for (const v of variants) {
      const key = `matrix/${session.id}/${Date.now()}-${v.id}.jpg`;
      await uploadFile(key, v.buffer, "image/jpeg");
      const compliance = await checkAmazonMainImage(v.buffer, { category });
      exports.push({
        id: v.id,
        label: v.label,
        url: getPublicUrl(key),
        transform: v.transform,
        passed: compliance.passed,
        riskScore: compliance.suppressionRisk.score,
      });
    }

    const allPassed = exports.every((e) => e.passed);
    if (!allPassed && deducted) {
      await refundCredits(session.id, cost, "矩阵变体未全部过审，积分退还");
      deducted = false;
    }

    return NextResponse.json({ variants: exports, creditsUsed: allPassed ? cost : 0 });
  } catch (error) {
    if (deducted) {
      await refundCredits(session.id, cost, "矩阵生成失败退还").catch(() => {});
    }
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return NextResponse.json({ error: "积分不足" }, { status: 402 });
    }
    return NextResponse.json({ error: "矩阵生成失败" }, { status: 500 });
  }
}
