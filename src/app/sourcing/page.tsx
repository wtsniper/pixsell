"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { CATEGORY_LABELS } from "@/lib/compliance/categories";
import type { ProductCategory } from "@/lib/compliance/types";
import { BatchMode } from "@/lib/constants";
import { Loader2, Link2 } from "lucide-react";

export default function SourcingPage() {
  const [urls, setUrls] = useState("");
  const [category, setCategory] = useState<ProductCategory>("general");
  const [mode, setMode] = useState<string>(BatchMode.CHECK);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<{ passedItems: number; failedItems: number; totalItems: number } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => {
      if (!r.ok) window.location.href = "/login?redirect=/sourcing";
    });
  }, []);

  const run = async () => {
    setLoading(true);
    setError(null);
    setJob(null);
    try {
      const res = await fetch("/api/sourcing/1688", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ urls, category, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "处理失败");
      setJob(data.job);
    } catch (e) {
      setError(e instanceof Error ? e.message : "处理失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-zinc-900">1688 货源图流水线</h1>
        <p className="mt-2 text-zinc-600">
          粘贴 1688/供应商图片直链（每行一个），自动 OCR 中文检测 → 白底修复 → 双平台导出。
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <label className="text-sm font-medium text-zinc-700">图片 URL 列表</label>
            <textarea
              value={urls}
              onChange={(e) => setUrls(e.target.value)}
              rows={8}
              placeholder={"https://example.com/image1.jpg\nhttps://example.com/image2.png"}
              className="mt-1 w-full rounded-xl border border-zinc-300 bg-zinc-50 p-3 font-mono text-sm focus:border-orange-400 focus:outline-none focus:ring-1 focus:ring-orange-400"
            />
            <p className="mt-1 text-xs text-zinc-500">每行一个直链，最多 20 张</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-zinc-700">处理模式</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              >
                <option value={BatchMode.CHECK}>仅检测（免费）</option>
                <option value={BatchMode.FIX_AMAZON}>修复 Amazon（1 积分/张）</option>
                <option value={BatchMode.FIX_MULTI}>全平台修复（2 积分/张）</option>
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
          <button
            onClick={run}
            disabled={loading || !urls.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            开始处理
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {job && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
            完成 {job.totalItems} 张 · 通过 {job.passedItems} · 未通过 {job.failedItems}
            <Link href="/archive" className="ml-2 text-orange-600 hover:underline">
              查看档案 →
            </Link>
          </div>
        )}
      </main>
    </>
  );
}
