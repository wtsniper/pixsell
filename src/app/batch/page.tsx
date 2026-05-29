"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { CATEGORY_LABELS } from "@/lib/compliance/categories";
import type { ProductCategory } from "@/lib/compliance/types";
import { BatchMode } from "@/lib/constants";
import { Loader2, Upload, FileArchive, CheckCircle2, XCircle, Download } from "lucide-react";

interface BatchItemResult {
  id: string;
  fileName: string;
  passed: boolean | null;
  riskScore: number | null;
  status: string;
  resultUrl?: string | null;
  error?: string | null;
}

interface BatchJobResult {
  id: string;
  status: string;
  mode: string;
  totalItems: number;
  processedItems: number;
  passedItems: number;
  failedItems: number;
  creditsUsed: number;
  items: BatchItemResult[];
}

export default function BatchPage() {
  const [category, setCategory] = useState<ProductCategory>("general");
  const [mode, setMode] = useState<string>(BatchMode.CHECK);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<BatchJobResult | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => {
        if (!r.ok) window.location.href = "/login?redirect=/batch";
      })
      .catch(() => {
        window.location.href = "/login?redirect=/batch";
      });
  }, []);

  const submit = async () => {
    if (!zipFile) {
      setError("请选择 ZIP 文件");
      return;
    }
    setLoading(true);
    setError(null);
    setJob(null);

    try {
      const formData = new FormData();
      formData.append("zip", zipFile);
      formData.append("mode", mode);
      formData.append("category", category);
      if (csvFile) formData.append("csv", csvFile);

      const res = await fetch("/api/batch", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "批量处理失败");
      setJob(data.job);
    } catch (err) {
      setError(err instanceof Error ? err.message : "批量处理失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-zinc-900">批量 SKU 审计</h1>
        <p className="mt-2 text-zinc-600">
          上传工厂/1688 货源 ZIP（最多 50 张），批量检测或修复。可选 CSV 映射 ASIN（列：filename, asin）。
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-zinc-200 bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-zinc-700">处理模式</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value={BatchMode.CHECK}>仅检测（免费）</option>
                <option value={BatchMode.FIX_AMAZON}>检测 + Amazon 修复（1 积分/张）</option>
                <option value={BatchMode.FIX_MULTI}>检测 + 全平台修复（2 积分/张）</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-zinc-700">产品类目</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                {(Object.entries(CATEGORY_LABELS) as [ProductCategory, string][]).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-6 py-10 hover:border-orange-300">
              <FileArchive className="mb-2 h-8 w-8 text-orange-500" />
              <span className="text-sm font-medium">{zipFile ? zipFile.name : "选择 ZIP 文件"}</span>
              <input
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <div>
            <label className="text-sm font-medium text-zinc-700">ASIN 映射 CSV（可选）</label>
            <input
              type="file"
              accept=".csv,text/csv"
              className="mt-1 block w-full text-sm"
              onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-zinc-500">也可在文件名中包含 ASIN，如 B0XXXXXXX.jpg</p>
          </div>

          <button
            onClick={submit}
            disabled={loading || !zipFile}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-6 py-2.5 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {loading ? "处理中…" : "开始批量处理"}
          </button>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">{error}</div>
        )}

        {job && (
          <div className="mt-8">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  完成 {job.processedItems}/{job.totalItems} 张 · 通过 {job.passedItems} · 未通过{" "}
                  {job.failedItems}
                  {job.creditsUsed > 0 && ` · 消耗 ${job.creditsUsed} 积分`}
                </span>
                <a
                  href={`/api/batch/${job.id}/download`}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载结果 ZIP
                </a>
              </div>
            </div>
            <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
              {job.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    {item.passed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                    )}
                    <span className="truncate font-medium">{item.fileName}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-zinc-500">
                    {item.riskScore != null && <span>风险 {item.riskScore}</span>}
                    {item.resultUrl && (
                      <a href={item.resultUrl} download className="text-orange-600 hover:underline">
                        下载
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Link href="/archive" className="mt-4 inline-block text-sm text-orange-600 hover:underline">
              查看 ASIN 合规档案 →
            </Link>
          </div>
        )}
      </main>
    </>
  );
}
