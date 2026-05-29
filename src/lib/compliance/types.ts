export type CheckStatus = "pass" | "warning" | "fail";

export type ProductCategory = "general" | "shoes" | "apparel" | "electronics";

export type RiskLevel = "low" | "medium" | "high" | "critical";

export interface ComplianceItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  suggestion?: string;
  weight?: number;
}

export interface SuppressionRisk {
  score: number;
  level: RiskLevel;
  label: string;
  summary: string;
}

export interface ExportGate {
  allowed: boolean;
  reason?: string;
  riskThreshold: number;
}

export interface CategoryBenchmark {
  rejectionRate: number;
  sampleSize: number;
  topReasons: string[];
  percentile?: number;
}

export interface CompareResult {
  similarity: number;
  occupancyDelta: number;
  brightnessDelta: number;
  status: CheckStatus;
  detail: string;
}

export interface PlatformStatus {
  ready: boolean;
  blockers: string[];
  summary: string;
}

export interface PlatformReadiness {
  amazon: PlatformStatus;
  tiktokShop: PlatformStatus;
}

export interface ActionStep {
  priority: number;
  title: string;
  description: string;
  autoFixable: boolean;
  itemId?: string;
  severity: CheckStatus;
}

export interface ComplianceReport {
  platform: "amazon";
  imageType: "main";
  category: ProductCategory;
  passed: boolean;
  score: number;
  suppressionRisk: SuppressionRisk;
  exportGate: ExportGate;
  ruleVersion: string;
  width: number;
  height: number;
  format: string;
  items: ComplianceItem[];
  ocrText?: string;
  categoryBenchmark?: CategoryBenchmark;
  compareResult?: CompareResult;
  platformReadiness?: PlatformReadiness;
  actionPlan?: ActionStep[];
  checkedAt: string;
}

export interface FixExportFile {
  platform: "amazon" | "tts";
  label: string;
  url: string;
  width: number;
  height: number;
  filename: string;
}

export interface MatrixVariant {
  id: string;
  label: string;
  buffer: Buffer;
  transform: string;
}
