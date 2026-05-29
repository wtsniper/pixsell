import { NextRequest, NextResponse } from "next/server";
import { checkAmazonMainImage, parseCategory } from "@/lib/compliance";
import { getSessionFromRequest } from "@/lib/auth";
import { saveComplianceRecord } from "@/lib/archive/records";
import { computeImageHash, getUserArchiveHashes } from "@/lib/archive/image-hashes";
import { RecordType } from "@/lib/constants";
import { getKnownInfringementHashes } from "@/lib/compliance/infringement-library";
import { uploadFile } from "@/lib/storage";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const reference = formData.get("reference");
    const category = parseCategory(formData.get("category")?.toString());
    const asin = formData.get("asin")?.toString()?.trim();

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "请上传图片文件" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "仅支持 JPG、PNG、WEBP 格式" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const referenceBuffer =
      reference instanceof File && reference.size > 0
        ? Buffer.from(await reference.arrayBuffer())
        : undefined;

    const session = getSessionFromRequest(request);
    const imageHash = await computeImageHash(buffer);
    const [archiveHashes, knownHashes] = session
      ? await Promise.all([
          getUserArchiveHashes(session.id),
          getKnownInfringementHashes(),
        ])
      : [[], await getKnownInfringementHashes()];

    const report = await checkAmazonMainImage(buffer, {
      category,
      referenceBuffer,
      imageHash,
      archiveHashes,
      knownHashes,
    });

    let recordId: string | undefined;
    if (session) {
      const ext = file.type.includes("png") ? "png" : "jpg";
      const sourceKey = `checks/${session.id}/${Date.now()}-source.${ext}`;
      await uploadFile(sourceKey, buffer, file.type);
      const record = await saveComplianceRecord({
        userId: session.id,
        report,
        recordType: RecordType.CHECK,
        asin,
        fileName: file.name,
        sourceKey,
        perceptualHash: imageHash,
      });
      recordId = record.id;
    }

    return NextResponse.json({ report, recordId });
  } catch (error) {
    console.error("[compliance/check]", error);
    return NextResponse.json({ error: "图片分析失败，请换一张图片重试" }, { status: 500 });
  }
}
