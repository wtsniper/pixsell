export const CURRENT_RULE_VERSION = "2026.05.1";

export const RULE_CHANGELOG = [
  {
    version: "2026.05.1",
    title: "Phase 3 全功能上线",
    summary:
      "新增上传门禁、竞品对比、QR/sRGB 检测、侵权相似度、多店裂变、1688 流水线、B2B API、类目拒审率库",
    date: "2026-05-23",
  },
  {
    version: "2026.04.1",
    title: "Phase 2 工作流",
    summary: "批量 SKU 审计、申诉 PDF、ASIN 档案、假 badge 检测",
    date: "2026-04-15",
  },
  {
    version: "2026.03.1",
    title: "Phase 1 合规引擎",
    summary: "OCR 中文检测、Suppress 风险分、双平台导出",
    date: "2026-03-01",
  },
];

export function getActiveRuleVersion(): string {
  return CURRENT_RULE_VERSION;
}
