import type { ComplianceItem, ProductCategory } from "./types";

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  general: "通用 / 其他",
  shoes: "鞋靴",
  apparel: "服装配饰",
  electronics: "电子3C",
};

export function getCategoryChecks(category: ProductCategory): ComplianceItem[] {
  switch (category) {
    case "shoes":
      return [
        {
          id: "category-shoes-angle",
          label: "鞋类角度规范",
          status: "warning",
          detail: "Amazon 鞋类主图建议：单只、左鞋、45° 朝向右侧",
          suggestion: "请人工确认角度与朝向，算法暂无法自动判断",
          weight: 8,
        },
      ];
    case "apparel":
      return [
        {
          id: "category-apparel-model",
          label: "服装模特规范",
          status: "warning",
          detail: "非成人服装主图禁止真人模特；成人服装可用模特",
          suggestion: "童装/婴儿装请使用平铺图，避免真人模特",
          weight: 8,
        },
      ];
    case "electronics":
      return [
        {
          id: "category-electronics-cert",
          label: "3C 认证标识",
          status: "warning",
          detail: "美站部分 3C 产品需在附图展示 FCC-ID 等认证（主图仍禁止文字）",
          suggestion: "主图保持无文字，认证信息放在附图 slot 2-9",
          weight: 5,
        },
      ];
    default:
      return [];
  }
}

export function parseCategory(value: string | null | undefined): ProductCategory {
  const valid: ProductCategory[] = ["general", "shoes", "apparel", "electronics"];
  if (value && valid.includes(value as ProductCategory)) {
    return value as ProductCategory;
  }
  return "general";
}
