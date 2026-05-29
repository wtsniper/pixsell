"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Coins, ShieldAlert, TrendingUp } from "lucide-react";

interface Transaction {
  id: string;
  amount: number;
  type: string;
  description: string | null;
  createdAt: string;
}

interface ComplianceSummary {
  summary: {
    total: number;
    failed: number;
    highRisk: number;
    avgRisk: number;
    passRate: number;
  };
  recentIssues: Array<{
    id: string;
    asin: string | null;
    fileName: string | null;
    riskScore: number;
    passed: boolean;
  }>;
  riskyAsins: Array<{ key: string; count: number; maxRisk: number; failed: number }>;
}

export default function AccountPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [compliance, setCompliance] = useState<ComplianceSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/user/credits").then(async (r) => {
        if (r.status === 401) {
          window.location.href = "/login";
          return null;
        }
        return r.json();
      }),
      fetch("/api/user/compliance-summary", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([credits, summary]) => {
        if (credits) {
          setBalance(credits.balance);
          setTransactions(credits.transactions);
        }
        if (summary) setCompliance(summary);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-zinc-900">我的账户</h1>

        {loading ? (
          <p className="mt-8 text-zinc-500">加载中…</p>
        ) : (
          <>
            <div className="mt-8 rounded-2xl border border-orange-200 bg-orange-50 p-6">
              <div className="flex items-center gap-3">
                <Coins className="h-8 w-8 text-orange-600" />
                <div>
                  <p className="text-sm text-orange-800">当前积分</p>
                  <p className="text-3xl font-bold text-orange-900">
                    {balance === 999999 ? "∞ 无限" : balance}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm text-orange-800">
                Amazon 修复 1 积分 · 全平台 2 积分 · 失败自动退还
              </p>
              <Link
                href="/pricing"
                className="mt-4 inline-block rounded-lg border border-orange-300 bg-white px-4 py-2 text-sm font-medium text-orange-700 hover:bg-orange-100"
              >
                购买积分 →
              </Link>
            </div>

            {compliance && compliance.summary.total > 0 && (
              <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6">
                <div className="flex items-center gap-2 font-semibold text-zinc-900">
                  <ShieldAlert className="h-5 w-5 text-orange-600" />
                  Listing 合规健康度
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="rounded-xl bg-zinc-50 p-3 text-center">
                    <p className="text-2xl font-bold text-zinc-900">{compliance.summary.passRate}%</p>
                    <p className="text-xs text-zinc-500">通过率</p>
                  </div>
                  <div className="rounded-xl bg-zinc-50 p-3 text-center">
                    <p className="text-2xl font-bold text-zinc-900">{compliance.summary.avgRisk}</p>
                    <p className="text-xs text-zinc-500">平均风险分</p>
                  </div>
                  <div className="rounded-xl bg-zinc-50 p-3 text-center">
                    <p className="text-2xl font-bold text-orange-600">{compliance.summary.highRisk}</p>
                    <p className="text-xs text-zinc-500">高风险记录</p>
                  </div>
                  <div className="rounded-xl bg-zinc-50 p-3 text-center">
                    <p className="text-2xl font-bold text-zinc-900">{compliance.summary.total}</p>
                    <p className="text-xs text-zinc-500">检测/修复次数</p>
                  </div>
                </div>
                {compliance.riskyAsins.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-zinc-700">需关注的 ASIN / 文件</p>
                    <ul className="mt-2 space-y-1 text-sm text-zinc-600">
                      {compliance.riskyAsins.slice(0, 5).map((a) => (
                        <li key={a.key} className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2">
                          <span>{a.key}</span>
                          <span className="text-amber-800">最高风险 {a.maxRisk}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/archive"
                      className="mt-3 inline-flex items-center gap-1 text-sm text-orange-600 hover:underline"
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      查看完整档案 →
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="mt-10">
              <h2 className="font-semibold text-zinc-900">积分流水</h2>
              {transactions.length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">暂无记录</p>
              ) : (
                <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                  {transactions.map((tx) => (
                    <li key={tx.id} className="flex items-center justify-between px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium text-zinc-900">
                          {tx.description ?? tx.type}
                        </p>
                        <p className="text-zinc-500">
                          {new Date(tx.createdAt).toLocaleString("zh-CN")}
                        </p>
                      </div>
                      <span
                        className={
                          tx.amount >= 0
                            ? "font-semibold text-emerald-600"
                            : "font-semibold text-zinc-700"
                        }
                      >
                        {tx.amount >= 0 ? "+" : ""}
                        {tx.amount}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/check"
                className="inline-flex rounded-lg bg-orange-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-orange-600"
              >
                去检测 / 修复主图
              </Link>
              <Link
                href="/archive"
                className="inline-flex rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                ASIN 合规档案
              </Link>
              <Link
                href="/batch"
                className="inline-flex rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                批量 SKU 审计
              </Link>
              <Link
                href="/settings"
                className="inline-flex rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                通知设置
              </Link>
            </div>
          </>
        )}
      </main>
    </>
  );
}
