import type { ActionStep, ComplianceItem, ComplianceReport } from "./types";

const AUTO_FIXABLE = new Set([
  "background",
  "occupancy",
  "dimensions",
  "format",
  "srgb-profile",
]);

const PRIORITY: Record<string, number> = {
  "infringement-similarity": 1,
  "competitor-compare": 2,
  "text-watermark": 3,
  "chinese-text": 4,
  "badge-keywords": 5,
  "fake-badge": 6,
  "qr-code": 7,
  background: 8,
  "multi-product": 9,
  dimensions: 10,
  occupancy: 11,
  "store-duplicate": 12,
  format: 13,
  "srgb-profile": 14,
};

function stepFromItem(item: ComplianceItem, priority: number): ActionStep {
  return {
    priority,
    title: item.label,
    description: item.suggestion ?? item.detail,
    autoFixable: AUTO_FIXABLE.has(item.id),
    itemId: item.id,
    severity: item.status,
  };
}

export function buildActionPlan(report: ComplianceReport): ActionStep[] {
  const actionable = report.items.filter((i) => i.status !== "pass");
  actionable.sort((a, b) => (PRIORITY[a.id] ?? 50) - (PRIORITY[b.id] ?? 50));

  const steps = actionable.map((item, i) => stepFromItem(item, i + 1));

  if (steps.length === 0 && !report.exportGate?.allowed) {
    steps.push({
      priority: 1,
      title: "风险分偏高",
      description: report.exportGate?.reason ?? "建议人工复核后再上传",
      autoFixable: false,
      severity: "warning",
    });
  }

  if (report.exportGate?.allowed && steps.length === 0) {
    steps.push({
      priority: 1,
      title: "可以上传",
      description: "当前报告已达导出门禁，建议保存 ASIN 合规档案备查",
      autoFixable: false,
      severity: "pass",
    });
  }

  return steps.slice(0, 8);
}
