import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generateAppealPdf } from "@/lib/appeal/pdf";
import { isAdminUser } from "@/lib/credits";
import { hasAppealPackAccess } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAuth(_request);
  if (session instanceof NextResponse) return session;

  const isAdmin = await isAdminUser(session.id, session.role);
  if (!isAdmin && !(await hasAppealPackAccess(session.id))) {
    return NextResponse.json(
      { error: "申诉 PDF 需要 Pro 或 Business 订阅，请升级套餐后下载" },
      { status: 403 }
    );
  }

  const { id } = await params;
  const record = await prisma.complianceRecord.findFirst({
    where: { id, userId: session.id },
  });

  if (!record) {
    return NextResponse.json({ error: "记录不存在" }, { status: 404 });
  }

  const pdf = await generateAppealPdf(record);
  const filename = `appeal-${record.asin ?? record.id}.pdf`;

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
