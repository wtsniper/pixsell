import type { ComplianceItem, RiskLevel, SuppressionRisk } from "./types";

/** Item id → suppress 权重（越高越容易导致 listing 被处理） */
const ITEM_RISK_WEIGHT: Record<string, number> = {
  background: 22,
  "text-watermark": 25,
  "badge-keywords": 20,
  "competitor-compare": 12,
  "infringement-similarity": 20,
  "qr-code": 18,
  "srgb-profile": 6,
  "fake-badge": 22,
  "chinese-text": 18,
  dimensions: 15,
  occupancy: 15,
  format: 8,
  "file-size": 5,
  "category-shoes-angle": 6,
  "category-apparel-model": 6,
  "category-electronics-cert": 4,
  "multi-product": 16,
  "store-duplicate": 14,
};

function statusRisk(status: ComplianceItem["status"]): number {
  if (status === "fail") return 1;
  if (status === "warning") return 0.45;
  return 0;
}

export function computeSuppressionRisk(items: ComplianceItem[]): SuppressionRisk {
  let totalWeight = 0;
  let weightedRisk = 0;
  const issues: string[] = [];

  for (const item of items) {
    const w = item.weight ?? ITEM_RISK_WEIGHT[item.id] ?? 10;
    totalWeight += w;
    const r = statusRisk(item.status);
    weightedRisk += w * r;
    if (item.status === "fail") issues.push(item.label);
    else if (item.status === "warning" && r > 0) issues.push(`${item.label}(需确认)`);
  }

  const score = totalWeight > 0 ? Math.round((weightedRisk / totalWeight) * 100) : 0;

  let level: RiskLevel = "low";
  let label = "低风险";
  if (score >= 75) {
    level = "critical";
    label = "极高风险";
  } else if (score >= 50) {
    level = "high";
    label = "高风险";
  } else if (score >= 25) {
    level = "medium";
    label = "中风险";
  }

  const summary =
    issues.length === 0
      ? "当前未发现明显 suppress 风险项，建议仍人工复核文字与类目特例"
      : `发现 ${issues.length} 项风险：${issues.slice(0, 3).join("、")}${issues.length > 3 ? "…" : ""}`;

  return { score, level, label, summary };
}

export function riskLevelColor(level: RiskLevel): string {
  switch (level) {
    case "critical":
      return "text-red-700 bg-red-50 border-red-200";
    case "high":
      return "text-orange-700 bg-orange-50 border-orange-200";
    case "medium":
      return "text-amber-700 bg-amber-50 border-amber-200";
    default:
      return "text-emerald-700 bg-emerald-50 border-emerald-200";
  }
}
