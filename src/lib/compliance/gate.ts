import type { ComplianceReport } from "./types";

export const DEFAULT_RISK_THRESHOLD = 50;

export function evaluateExportGate(
  report: ComplianceReport,
  threshold = DEFAULT_RISK_THRESHOLD
): ComplianceReport["exportGate"] {
  if (!report.passed) {
    return {
      allowed: false,
      reason: "存在 fail 级不合规项，请先修复后再导出",
      riskThreshold: threshold,
    };
  }
  if (report.suppressionRisk.score > threshold) {
    return {
      allowed: false,
      reason: `Suppress 风险 ${report.suppressionRisk.score} 超过阈值 ${threshold}，建议修复后导出`,
      riskThreshold: threshold,
    };
  }
  return {
    allowed: true,
    riskThreshold: threshold,
  };
}

export function isExportAllowed(report: ComplianceReport, threshold?: number): boolean {
  return evaluateExportGate(report, threshold).allowed;
}
