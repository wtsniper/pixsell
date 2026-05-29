import type { ComplianceReport } from "@/lib/compliance/types";
import { RecordType } from "@/lib/constants";
import { getActiveRuleVersion } from "@/lib/rules/version";
import { prisma } from "@/lib/prisma";

export interface SaveRecordInput {
  userId: string;
  report: ComplianceReport;
  recordType: (typeof RecordType)[keyof typeof RecordType];
  asin?: string;
  fileName?: string;
  sourceKey?: string;
  resultKey?: string;
  imageId?: string;
  perceptualHash?: string;
}

export async function saveComplianceRecord(input: SaveRecordInput) {
  const {
    report,
    userId,
    recordType,
    asin,
    fileName,
    sourceKey,
    resultKey,
    imageId,
    perceptualHash,
  } = input;

  return prisma.complianceRecord.create({
    data: {
      userId,
      asin: asin || undefined,
      category: report.category,
      recordType,
      sourceKey,
      resultKey,
      fileName,
      reportJson: JSON.stringify(report),
      passed: report.passed,
      riskScore: report.suppressionRisk.score,
      riskLevel: report.suppressionRisk.level,
      ruleVersion: report.ruleVersion ?? getActiveRuleVersion(),
      imageId,
      perceptualHash,
    },
  });
}

export function parseReportJson(json: string): ComplianceReport {
  return JSON.parse(json) as ComplianceReport;
}

export function extractAsinFromFilename(name: string): string | undefined {
  const match = name.match(/B0[A-Z0-9]{8}/i);
  return match ? match[0].toUpperCase() : undefined;
}
