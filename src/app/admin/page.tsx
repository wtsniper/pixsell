"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";

interface Stats {
  users: number;
  records: number;
  batches: number;
  payments: number;
  pendingFeedback: number;
}

interface Feedback {
  id: string;
  asin: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  user: { email: string };
}

const STAT_LABELS: Record<keyof Stats, string> = {
  users: "用户数",
  records: "合规记录",
  batches: "批量任务",
  payments: "支付笔数",
  pendingFeedback: "待处理反馈",
};

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/stats", { credentials: "include" }),
      fetch("/api/admin/feedback", { credentials: "include" }),
    ])
      .then(async ([s, f]) => {
        if (s.status === 403) throw new Error("需要管理员账号");
        if (s.status === 401) {
          window.location.href = "/login?redirect=/admin";
          return;
        }
        setStats(await s.json());
        setFeedbacks((await f.json()).feedbacks);
      })
      .catch((e) => setError(e.message));
  }, []);

  const review = async (id: string) => {
    await fetch("/api/admin/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ feedbackId: id }),
    });
    setFeedbacks((prev) => prev.filter((f) => f.id !== id));
  };

  const refreshStats = async () => {
    await fetch("/api/admin/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ action: "refresh_stats" }),
    });
    alert("类目拒审率已刷新");
  };

  if (error) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-2xl px-4 py-16 text-center text-red-600">{error}</main>
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">管理后台</h1>
        {stats && (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
            {(Object.entries(stats) as [keyof Stats, number][]).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-zinc-200 p-4 text-center">
                <div className="text-2xl font-bold">{v}</div>
                <div className="text-xs text-zinc-500">{STAT_LABELS[k]}</div>
              </div>
            ))}
          </div>
        )}
        <button
          onClick={refreshStats}
          className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white"
        >
          刷新类目拒审率库
        </button>
        <h2 className="mt-10 font-semibold">待处理拒审反馈</h2>
        <ul className="mt-4 space-y-3">
          {feedbacks.map((f) => (
            <li key={f.id} className="rounded-xl border border-zinc-200 p-4 text-sm">
              <div>{f.user.email} · {f.asin ?? "无 ASIN"}</div>
              <div className="text-zinc-500">{f.notes}</div>
              <button
                onClick={() => review(f.id)}
                className="mt-2 rounded bg-orange-500 px-3 py-1 text-white"
              >
                标记已审 + 更新规则库
              </button>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
