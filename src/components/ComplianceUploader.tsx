"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Download,
  Coins,
  ShieldAlert,
  ListChecks,
  Store,
} from "lucide-react";
import type {
  ComplianceReport,
  ComplianceItem,
  ProductCategory,
  FixExportFile,
} from "@/lib/compliance/types";
import { CATEGORY_LABELS } from "@/lib/compliance/categories";
import { riskLevelColor } from "@/lib/compliance/risk-score";

const STATUS_ICON = {
  pass: CheckCircle2,
  warning: AlertTriangle,
  fail: XCircle,
} as const;

const STATUS_STYLE = {
  pass: "text-emerald-600 bg-emerald-50 border-emerald-200",
  warning: "text-amber-600 bg-amber-50 border-amber-200",
  fail: "text-red-600 bg-red-50 border-red-200",
} as const;

function ResultItem({ item }: { item: ComplianceItem }) {
  const Icon = STATUS_ICON[item.status];
  return (
    <div className={`rounded-xl border p-4 ${STATUS_STYLE[item.status]}`}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{item.label}</div>
          <p className="mt-1 text-sm opacity-90">{item.detail}</p>
          {item.suggestion && (
            <p className="mt-2 text-sm font-medium">建议：{item.suggestion}</p>
          )}
        </div>
      </div>
    </div>
  );
}

interface FixResultState {
  resultUrl: string;
  exports: FixExportFile[];
  width: number;
  height: number;
  method: string;
  creditsUsed: number;
  refunded?: boolean;
  partial?: boolean;
  compliance: ComplianceReport;
}

function fixMethodLabel(method: string): string {
  if (method === "removebg") return "Remove.bg 抠图";
  if (method === "resize") return "白底放大";
  return "Sharp 抠图";
}

export function ComplianceUploader() {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [currentFile, setCurrentFile] = useState<File | null>(null);
  const [category, setCategory] = useState<ProductCategory>("general");
  const [asin, setAsin] = useState("");
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ComplianceReport | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [user, setUser] = useState<{ credits?: number } | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [fixResult, setFixResult] = useState<FixResultState | null>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (r) => {
        if (!r.ok) return null;
        try {
          return r.json();
        } catch {
          return null;
        }
      })
      .then((d) => setUser(d?.user ?? null))
      .catch(() => setUser(null));
  }, []);

  const analyze = useCallback(
    async (file: File, cat: ProductCategory = category) => {
      setLoading(true);
      setError(null);
      setReport(null);
      setFixResult(null);
      setCurrentFile(file);

      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      const previewUrl = URL.createObjectURL(file);
      previewRef.current = previewUrl;
      setPreview(previewUrl);
      setFileName(file.name);

      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("category", cat);
        if (referenceFile) formData.append("reference", referenceFile);

        const res = await fetch("/api/compliance/check", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "检测失败");
        }

        setReport(data.report);
      } catch (err) {
        setError(err instanceof Error ? err.message : "检测失败");
      } finally {
        setLoading(false);
      }
    },
    [category, referenceFile]
  );

  const fixImage = async (exportMode: "amazon" | "multi") => {
    if (!currentFile) return;
    if (!user) {
      router.push("/login?redirect=/check");
      return;
    }
    setFixing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", currentFile);
      formData.append("exportMode", exportMode);
      formData.append("category", category);
      if (asin.trim()) formData.append("asin", asin.trim());

      const res = await fetch("/api/fix/white-bg", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();

      if (res.status === 401) {
        router.push("/login?redirect=/check");
        return;
      }
      if (res.status === 402) {
        setError(data.error ?? "积分不足");
        return;
      }
      if (!res.ok) {
        throw new Error(data.error ?? "修复失败");
      }

      setFixResult(data);
      setReport(data.compliance);
      const me = await fetch("/api/auth/me").then((r) => r.json());
      setUser(me.user);

      if (previewRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewRef.current);
      previewRef.current = data.resultUrl;
      setPreview(data.resultUrl);
      setFileName("修复结果.jpg");
      setError(null);

      if (data.compliance?.passed) {
        setError(null);
      } else if (data.refunded && data.exports?.length) {
        setError(
          "已生成修复文件（可下载），但仍有不合规项，积分已退还。请查看右侧报告或手动调整后重试。"
        );
      } else if (data.refunded) {
        setError("修复后仍未合规，积分已退还，请查看报告后手动调整");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "修复失败");
    } finally {
      setFixing(false);
    }
  };

  const onCategoryChange = (cat: ProductCategory) => {
    setCategory(cat);
    if (currentFile) void analyze(currentFile, cat);
  };

  const onFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      void analyze(file);
    },
    [analyze]
  );

  const showFixButton = report && (!fixResult || fixResult.refunded);
  const downloadExports =
    fixResult?.exports?.length
      ? fixResult.exports
      : fixResult?.resultUrl
        ? [
            {
              platform: "amazon" as const,
              label: "修复结果",
              url: fixResult.resultUrl,
              width: fixResult.width,
              height: fixResult.height,
              filename: "fixed-main.jpg",
            },
          ]
        : [];
  const risk = report?.suppressionRisk;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1">
          <label className="block text-sm font-medium text-zinc-700">产品类目</label>
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as ProductCategory)}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm sm:max-w-xs"
          >
            {(Object.entries(CATEGORY_LABELS) as [ProductCategory, string][]).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              )
            )}
          </select>
          <p className="mt-1 text-xs text-zinc-500">类目影响专项合规提示（鞋/服/3C）</p>
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium text-zinc-700">
            ASIN（可选，用于导出文件名）
          </label>
          <input
            type="text"
            value={asin}
            onChange={(e) => setAsin(e.target.value.toUpperCase())}
            placeholder="B0XXXXXXXX"
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm sm:max-w-xs"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm font-medium text-zinc-700">
            竞品参考图（可选）
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 w-full text-sm sm:max-w-xs"
            onChange={(e) => setReferenceFile(e.target.files?.[0] ?? null)}
          />
          <p className="mt-1 text-xs text-zinc-500">上传 Top 竞品主图，检测侵权相似度</p>
        </div>
      </div>

      <label
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 transition-colors ${
          dragOver
            ? "border-orange-400 bg-orange-50"
            : "border-zinc-300 bg-zinc-50 hover:border-orange-300 hover:bg-orange-50/50"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFile(e.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <Upload className="mb-4 h-10 w-10 text-orange-500" />
        <p className="text-lg font-medium text-zinc-900">拖拽图片到此处，或点击上传</p>
        <p className="mt-2 text-sm text-zinc-500">支持 JPG / PNG / WEBP，最大 20MB</p>
        <p className="mt-1 text-xs text-zinc-400">
          检测 + 风险评分免费无限 · Amazon 修复 1 积分 · 全平台导出 2 积分
        </p>
      </label>

      {(loading || fixing) && (
        <div className="flex items-center justify-center gap-2 rounded-xl bg-zinc-100 py-8 text-zinc-600">
          <Loader2 className="h-5 w-5 animate-spin" />
          {fixing ? "正在修复白底主图（约 5–15 秒）…" : "正在分析图片合规性与 suppress 风险…"}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
          {error}
        </div>
      )}

      {preview && report && !loading && (
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 font-medium text-zinc-900">
              {fixResult ? "修复结果" : "预览"} · {fileName}
            </h3>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="预览"
              className="w-full rounded-xl border border-zinc-200 bg-white object-contain"
            />
            <p className="mt-2 text-sm text-zinc-500">
              {report.width}×{report.height}px · {report.format}
              {fixResult && ` · ${fixMethodLabel(fixResult.method)}`}
            </p>
            {fixResult?.compliance?.passed && (
              <p className="mt-2 text-sm font-medium text-emerald-700">
                修复完成，已通过合规复检，可直接下载导出。
              </p>
            )}
            {fixResult && !fixResult.compliance?.passed && downloadExports.length > 0 && (
              <p className="mt-2 text-sm font-medium text-amber-700">
                已生成修复文件，但尚未完全合规（积分已退还）。可先下载查看，再手动调整或重试修复。
              </p>
            )}
            {fixResult && downloadExports.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {downloadExports.map((exp) => (
                  <a
                    key={exp.platform}
                    href={exp.url}
                    download={exp.filename}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    {exp.label} {exp.width}×{exp.height}
                  </a>
                ))}
              </div>
            )}
            {fixResult && (
              <Link
                href="/archive"
                className="mt-3 inline-block text-sm text-orange-600 hover:underline"
              >
                查看 ASIN 合规档案 / 下载申诉 PDF →
              </Link>
            )}
            {fixResult?.refunded && (
              <p className="mt-2 text-sm text-amber-700">积分已退还（{fixResult.creditsUsed === 0 ? "0" : ""}消耗）</p>
            )}
          </div>

          <div>
            {risk && (
              <div
                className={`mb-4 rounded-2xl border p-5 ${riskLevelColor(risk.level)}`}
              >
                <div className="flex items-start gap-3">
                  <ShieldAlert className="h-6 w-6 shrink-0" />
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-semibold">Suppress 风险</span>
                      <span className="text-2xl font-bold">{risk.score}</span>
                      <span className="text-sm opacity-80">/ 100 · {risk.label}</span>
                    </div>
                    <p className="mt-1 text-sm opacity-90">{risk.summary}</p>
                  </div>
                </div>
              </div>
            )}

            {report.compareResult && (
              <div
                className={`mb-4 rounded-xl border p-4 text-sm ${
                  report.compareResult.status === "pass"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : report.compareResult.status === "warning"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-red-200 bg-red-50 text-red-900"
                }`}
              >
                <p className="font-medium">竞品主图对比</p>
                <p className="mt-1 opacity-90">{report.compareResult.detail}</p>
                <p className="mt-1 text-xs opacity-75">
                  相似度 {report.compareResult.similarity}% · 占比差{" "}
                  {Math.round(report.compareResult.occupancyDelta * 100)}%
                </p>
              </div>
            )}

            {report.platformReadiness && (
              <div className="mb-4 grid gap-3 sm:grid-cols-2">
                <div
                  className={`rounded-xl border p-4 text-sm ${
                    report.platformReadiness.amazon.ready
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <p className="font-medium">Amazon 上架就绪</p>
                  <p className="mt-1 opacity-90">{report.platformReadiness.amazon.summary}</p>
                </div>
                <div
                  className={`rounded-xl border p-4 text-sm ${
                    report.platformReadiness.tiktokShop.ready
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-sky-200 bg-sky-50 text-sky-900"
                  }`}
                >
                  <p className="font-medium">TikTok Shop 就绪</p>
                  <p className="mt-1 opacity-90">{report.platformReadiness.tiktokShop.summary}</p>
                </div>
              </div>
            )}

            {report.actionPlan && report.actionPlan.length > 0 && (
              <div className="mb-4 rounded-xl border border-zinc-200 bg-white p-4">
                <div className="flex items-center gap-2 font-medium text-zinc-900">
                  <ListChecks className="h-4 w-4 text-orange-600" />
                  整改行动清单
                </div>
                <ol className="mt-3 space-y-2">
                  {report.actionPlan.slice(0, 6).map((step, i) => (
                    <li
                      key={`${step.title}-${i}`}
                      className="flex gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-sm"
                    >
                      <span className="shrink-0 font-semibold text-orange-600">{i + 1}.</span>
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900">{step.title}</p>
                        <p className="mt-0.5 text-zinc-600">{step.description}</p>
                        {step.autoFixable && (
                          <span className="mt-1 inline-block text-xs text-orange-700">
                            可一键修复
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
                {report.items.some((i) => i.id === "store-duplicate") && (
                  <Link
                    href="/matrix"
                    className="mt-3 inline-flex items-center gap-1 text-sm text-orange-600 hover:underline"
                  >
                    <Store className="h-3.5 w-3.5" />
                    去生成多店矩阵变体 →
                  </Link>
                )}
              </div>
            )}

            {report.exportGate && (
              <div
                className={`mb-4 rounded-xl border p-4 text-sm ${
                  report.exportGate.allowed
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {report.exportGate.allowed
                  ? "✓ 已达导出门禁，可安全导出上传"
                  : `⛔ 导出门禁：${report.exportGate.reason}`}
              </div>
            )}

            {report.categoryBenchmark && (
              <div className="mb-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
                <p className="font-medium text-zinc-900">类目拒审率参考</p>
                <p className="mt-1 text-zinc-600">
                  {CATEGORY_LABELS[report.category]} 历史拒审率约 {report.categoryBenchmark.rejectionRate}%
                  （样本 {report.categoryBenchmark.sampleSize}）
                </p>
                {report.categoryBenchmark.percentile != null && (
                  <p className="mt-1 text-zinc-600">
                    你的主图质量超过约 {report.categoryBenchmark.percentile}% 同类卖家
                  </p>
                )}
              </div>
            )}

            <div
              className={`mb-6 rounded-2xl border p-6 ${
                report.passed
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-red-200 bg-red-50"
              }`}
            >
              <div className="flex items-center gap-3">
                {report.passed ? (
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                ) : (
                  <XCircle className="h-8 w-8 text-red-600" />
                )}
                <div>
                  <div className="text-xl font-semibold">
                    {report.passed ? "基本合规" : "存在不合规项"}
                  </div>
                  <div className="text-sm opacity-80">合规得分 {report.score}/100</div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {report.items.map((item, i) => (
                <ResultItem key={`${item.id}-${i}`} item={item} />
              ))}
            </div>

            {showFixButton && (
              <div className="mt-6 rounded-xl border border-orange-200 bg-orange-50 p-4">
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-5 w-5 text-orange-600" />
                  <div className="flex-1">
                    <p className="font-medium text-orange-900">一键白底修复</p>
                    <p className="mt-1 text-sm text-orange-800">
                      自动抠图 + 白底合成 + 平台尺寸导出
                      {user && (
                        <span className="ml-1 inline-flex items-center gap-0.5">
                          · 当前 <Coins className="inline h-3.5 w-3.5" />
                          {user.credits ?? 0} 积分
                        </span>
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => fixImage("amazon")}
                        disabled={fixing}
                        className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
                      >
                        {user ? "Amazon 2000²（1 积分）" : "登录后修复"}
                      </button>
                      <button
                        onClick={() => fixImage("multi")}
                        disabled={fixing}
                        className="rounded-lg border border-orange-400 bg-white px-4 py-2 text-sm font-medium text-orange-700 hover:bg-orange-100 disabled:opacity-50"
                      >
                        {user ? "Amazon + TTS（2 积分）" : "登录后修复"}
                      </button>
                    </div>
                    {!user && (
                      <p className="mt-2 text-xs text-orange-700">
                        未登录将跳转登录页 ·{" "}
                        <Link href="/register?redirect=/check" className="underline">
                          注册送 10 积分
                        </Link>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
