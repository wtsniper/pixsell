"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { CATEGORY_LABELS } from "@/lib/compliance/categories";
import type { ProductCategory } from "@/lib/compliance/types";
import { Loader2, Layers, Upload } from "lucide-react";

export default function MatrixPage() {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<ProductCategory>("general");
  const [loading, setLoading] = useState(false);
  const [variants, setVariants] = useState<Array<{ id: string; label: string; url: string; riskScore: number }>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => {
      if (!r.ok) window.location.href = "/login?redirect=/matrix";
    });
  }, []);

  const generate = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("category", category);
    try {
      const res = await fetch("/api/matrix/generate", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "生成失败");
      setVariants(data.variants);
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-zinc-900">多店矩阵裂变</h1>
        <p className="mt-2 text-zinc-600">同 SKU 生成 5 套不完全相同的合规主图，供多店铺货（2 积分）。</p>

        <div className="mt-8 space-y-6 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <label className="flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-6 py-10 transition-colors hover:border-orange-300 hover:bg-orange-50/50">
              <Upload className="mb-2 h-8 w-8 text-orange-500" />
              <span className="text-sm font-medium text-zinc-900">
                {file ? file.name : "拖拽图片到此处，或点击上传"}
              </span>
              <span className="mt-1 text-xs text-zinc-500">支持 JPG / PNG / WEBP</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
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
          <button
            onClick={generate}
            disabled={!file || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
            生成 5 套变体
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {variants.map((v) => (
            <div key={v.id} className="rounded-xl border border-zinc-200 p-3">
              <p className="text-sm font-medium">{v.label} · 风险 {v.riskScore}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.url} alt={v.label} className="mt-2 w-full rounded-lg bg-white object-contain" />
              <a href={v.url} download className="mt-2 inline-block text-sm text-orange-600 hover:underline">
                下载
              </a>
            </div>
          ))}
        </div>
        <Link href="/check" className="mt-6 inline-block text-sm text-zinc-500 hover:text-zinc-800">
          ← 返回检测
        </Link>
      </main>
    </>
  );
}
