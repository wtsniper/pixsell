import PDFDocument from "pdfkit";
import { downloadFile } from "@/lib/storage";
import { parseReportJson } from "@/lib/archive/records";
import type { ComplianceRecord } from "@prisma/client";

const STATUS_LABEL: Record<string, string> = {
  pass: "通过",
  warning: "需确认",
  fail: "不合规",
};

export async function generateAppealPdf(record: ComplianceRecord): Promise<Buffer> {
  const report = parseReportJson(record.reportJson);

  const chunks: Buffer[] = [];
  const doc = new PDFDocument({ margin: 50, size: "A4" });

  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.fontSize(20).text("PixSell 整改申诉包", { align: "center" });
  doc.moveDown(0.5);
  doc.fontSize(10).fillColor("#666").text(`生成时间：${new Date().toLocaleString("zh-CN")}`, {
    align: "center",
  });
  doc.moveDown(1);

  doc.fontSize(12).fillColor("#000");
  doc.text(`ASIN：${record.asin ?? "未填写"}`);
  doc.text(`文件名：${record.fileName ?? "—"}`);
  doc.text(`类目：${report.category}`);
  doc.text(`记录类型：${record.recordType === "FIX" ? "修复后复检" : "合规检测"}`);
  doc.text(
    `Suppress 风险：${report.suppressionRisk.score}/100（${report.suppressionRisk.label}）`
  );
  doc.text(`合规结论：${report.passed ? "基本合规" : "存在不合规项"}`);
  doc.moveDown(1);

  doc.fontSize(14).text("逐项检测对照", { underline: true });
  doc.moveDown(0.5);

  doc.fontSize(10);
  for (const item of report.items) {
    doc.text(`• ${item.label} [${STATUS_LABEL[item.status] ?? item.status}]`);
    doc.fillColor("#444").text(`  ${item.detail}`, { indent: 12 });
    if (item.suggestion) {
      doc.fillColor("#0066cc").text(`  建议：${item.suggestion}`, { indent: 12 });
    }
    doc.fillColor("#000");
    doc.moveDown(0.3);
  }

  doc.addPage();
  doc.fontSize(14).text("图片附件", { underline: true });
  doc.moveDown(0.5);

  const embedImage = async (label: string, key: string | null | undefined) => {
    if (!key) {
      doc.fontSize(10).text(`${label}：无`);
      doc.moveDown(0.5);
      return;
    }
    try {
      const buf = await downloadFile(key);
      doc.fontSize(10).text(label);
      doc.image(buf, { fit: [240, 240], align: "center" });
      doc.moveDown(0.5);
    } catch {
      doc.fontSize(10).text(`${label}：无法加载 (${key})`);
      doc.moveDown(0.5);
    }
  };

  await embedImage("原图", record.sourceKey);
  if (record.resultKey) {
    await embedImage("修复后", record.resultKey);
  }

  doc.moveDown(1);
  doc.fontSize(9).fillColor("#888").text(
    "本报告由 PixSell 自动生成，供 Amazon 申诉与内部质检存档使用。规则版本：2026-05 PixSell v1.",
    { align: "left" }
  );

  doc.end();
  return finished;
}
