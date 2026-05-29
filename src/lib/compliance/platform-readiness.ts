import type { ComplianceItem, ComplianceReport, PlatformReadiness } from "./types";

const AMAZON_BLOCKERS = new Set([
  "background",
  "dimensions",
  "occupancy",
  "format",
  "text-watermark",
  "chinese-text",
  "badge-keywords",
  "fake-badge",
  "qr-code",
  "multi-product",
  "infringement-similarity",
]);

const TTS_EXTRA_STRICT = new Set(["text-watermark", "chinese-text", "badge-keywords", "qr-code"]);

function blockersForPlatform(items: ComplianceItem[], strictText: boolean): string[] {
  const blockers: string[] = [];
  for (const item of items) {
    if (item.status === "fail") {
      if (AMAZON_BLOCKERS.has(item.id) || (strictText && TTS_EXTRA_STRICT.has(item.id))) {
        blockers.push(item.label);
      }
    } else if (item.status === "warning" && strictText && TTS_EXTRA_STRICT.has(item.id)) {
      blockers.push(`${item.label}(需确认)`);
    }
  }
  return [...new Set(blockers)];
}

export function evaluatePlatformReadiness(report: ComplianceReport): PlatformReadiness {
  const amazonBlockers = blockersForPlatform(report.items, false);
  const ttsBlockers = blockersForPlatform(report.items, true);

  const amazonReady = amazonBlockers.length === 0 && report.suppressionRisk.score <= 50;
  const ttsReady = ttsBlockers.length === 0 && report.suppressionRisk.score <= 40;

  return {
    amazon: {
      ready: amazonReady,
      blockers: amazonBlockers,
      summary: amazonReady
        ? "符合 Amazon 主图上传条件"
        : amazonBlockers.length
          ? `需处理：${amazonBlockers.slice(0, 2).join("、")}${amazonBlockers.length > 2 ? "…" : ""}`
          : `风险分 ${report.suppressionRisk.score} 偏高，建议修复后再传`,
    },
    tiktokShop: {
      ready: ttsReady,
      blockers: ttsBlockers,
      summary: ttsReady
        ? "符合 TikTok Shop 主图要求"
        : ttsBlockers.length
          ? `TTS 对文字更严：${ttsBlockers.slice(0, 2).join("、")}`
          : `风险分 ${report.suppressionRisk.score}，TTS 建议 ≤40 再传`,
    },
  };
}
