import { NextRequest, NextResponse } from "next/server";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import { requireApiAuth } from "@/lib/api/auth";

const ALLOWED = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(request);
  if (auth instanceof NextResponse) return auth;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const category = parseCategory(formData.get("category")?.toString());
    const reference = formData.get("reference");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "file required" }, { status: 400 });
    }
    if (!ALLOWED.has(file.type)) {
      return NextResponse.json({ error: "unsupported format" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const referenceBuffer =
      reference instanceof File ? Buffer.from(await reference.arrayBuffer()) : undefined;

    const report = await checkAmazonMainImage(buffer, { category, referenceBuffer });
    return NextResponse.json({ report });
  } catch (error) {
    console.error("[v1/check]", error);
    return NextResponse.json({ error: "check failed" }, { status: 500 });
  }
}
