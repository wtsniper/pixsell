import JSZip from "jszip";
import { downloadFile } from "@/lib/storage";
import { BatchMode } from "@/lib/constants";
import { exportFilenameForItem } from "@/lib/batch/processor";
import type { BatchItem, BatchJob } from "@prisma/client";

export async function buildBatchResultsZip(
  job: BatchJob,
  items: BatchItem[]
): Promise<Buffer> {
  const zip = new JSZip();
  const reportLines = ["filename,asin,passed,riskScore,status,error"];

  for (const item of items) {
    reportLines.push(
      [
        item.fileName,
        item.asin ?? "",
        item.passed == null ? "" : item.passed ? "yes" : "no",
        item.riskScore ?? "",
        item.status,
        item.error ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );

    if (!item.resultKey) {
      if (item.reportJson) {
        zip.file(`reports/${item.fileName.replace(/\.[^.]+$/, "")}.json`, item.reportJson);
      }
      continue;
    }

    try {
      const buffer = await downloadFile(item.resultKey);
      const outName =
        job.mode === BatchMode.CHECK
          ? item.fileName
          : exportFilenameForItem(item.fileName, item.asin, job.mode);
      zip.file(`images/${outName}`, buffer);
    } catch {
      /* skip missing files */
    }
  }

  zip.file("report.csv", reportLines.join("\n"));
  return Buffer.from(await zip.generateAsync({ type: "arraybuffer" }));
}
