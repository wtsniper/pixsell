"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { riskLevelColor } from "@/lib/compliance/risk-score";
import type { RiskLevel } from "@/lib/compliance/types";
import { FileText, Download, AlertCircle } from "lucide-react";

interface ArchiveRecord {
  id: string;
  asin: string | null;
  category: string;
  recordType: string;
  fileName: string | null;
  passed: boolean;
  riskScore: number;
  riskLevel: string;
  sourceUrl: string | null;
  resultUrl: string | null;
  createdAt: string;
}

export default function ArchivePage() {
  const [records, setRecords] = useState<ArchiveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [asinFilter, setAsinFilter] = useState("");
  const [feedbackId, setFeedbackId] = useState<string | null>(null);
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [appealAccess, setAppealAccess] = useState(false);

  const load = (asin?: string) => {
    setLoading(true);
    const q = asin ? `?asin=${encodeURIComponent(asin)}` : "";
    fetch(`/api/archive${q}`, { credentials: "include" })
      .then(async (r) => {
        if (r.status === 401) {
          window.location.href = "/login?redirect=/archive";
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d) setRecords(d.records);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAppealAccess(!!d.user?.appealPackAccess))
      .catch(() => setAppealAccess(false));
  }, []);

  const submitFeedback = async (record: ArchiveRecord) => {
    await fetch("/api/archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        recordId: record.id,
        asin: record.asin,
        reason: "amazon_rejected",
        notes: feedbackNotes,
      }),
    });
    setFeedbackId(null);
    setFeedbackNotes("");
    alert("感谢反馈，我们将用于优化检测规则");
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-zinc-900">ASIN 合规档案</h1>
        <p className="mt-2 text-zinc-600">
          检测与修复历史、Suppress 风险分、申诉 PDF 下载。登录后自动存档。
        </p>

        <div className="mt-6 flex gap-2">
          <input
            type="text"
            placeholder="按 ASIN 筛选 B0XXXXXXX"
            value={asinFilter}
            onChange={(e) => setAsinFilter(e.target.value.toUpperCase())}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
          <button
            onClick={() => load(asinFilter || undefined)}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white hover:bg-zinc-800"
          >
            筛选
          </button>
        </div>

        {loading ? (
          <p className="mt-8 text-zinc-500">加载中…</p>
        ) : records.length === 0 ? (
          <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 p-8 text-center text-zinc-500">
            暂无记录。去{" "}
            <Link href="/check" className="text-orange-600 hover:underline">
              检测主图
            </Link>{" "}
            后会自动存档。
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {records.map((r) => (
              <li key={r.id} className="rounded-xl border border-zinc-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-zinc-900">
                      {r.asin ?? "无 ASIN"} · {r.fileName ?? "—"}
                    </div>
                    <div className="mt-1 text-sm text-zinc-500">
                      {r.recordType === "FIX" ? "修复记录" : "检测记录"} ·{" "}
                      {new Date(r.createdAt).toLocaleString("zh-CN")}
                    </div>
                  </div>
                  <div className={`rounded-lg border px-3 py-1 text-sm ${riskLevelColor(r.riskLevel as RiskLevel)}`}>
                    风险 {r.riskScore} · {r.passed ? "合规" : "不合规"}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {appealAccess ? (
                    <a
                      href={`/api/archive/${r.id}/appeal`}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      申诉 PDF
                    </a>
                  ) : (
                    <Link
                      href="/pricing"
                      className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-sm text-orange-800 hover:bg-orange-100"
                      title="Pro 或 Business 订阅可下载申诉包"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      申诉 PDF · Pro 专享
                    </Link>
                  )}
                  {r.resultUrl && (
                    <a
                      href={r.resultUrl}
                      download
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      下载修复图
                    </a>
                  )}
                  <button
                    onClick={() => setFeedbackId(r.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm text-amber-800 hover:bg-amber-100"
                  >
                    <AlertCircle className="h-3.5 w-3.5" />
                    Amazon 仍拒审
                  </button>
                </div>

                {feedbackId === r.id && (
                  <div className="mt-3 rounded-lg bg-zinc-50 p-3">
                    <textarea
                      value={feedbackNotes}
                      onChange={(e) => setFeedbackNotes(e.target.value)}
                      placeholder="简述 Amazon 拒审原因（可选）"
                      className="w-full rounded border border-zinc-300 p-2 text-sm"
                      rows={2}
                    />
                    <button
                      onClick={() => submitFeedback(r)}
                      className="mt-2 rounded bg-orange-500 px-3 py-1 text-sm text-white"
                    >
                      提交反馈
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
