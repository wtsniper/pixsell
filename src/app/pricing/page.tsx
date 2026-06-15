"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/Header";
import { PACKAGES } from "@/lib/stripe/packages";
import { paypalAmountUsd } from "@/lib/payments/provider";
import { CheckCircle2, Loader2 } from "lucide-react";

function usdLabel(packageType: string): string {
  const pkg = PACKAGES.find((p) => p.type === packageType);
  return pkg ? paypalAmountUsd(pkg) : "—";
}

function PricingContent() {
  const searchParams = useSearchParams();
  const checkout = searchParams.get("checkout");
  const provider = searchParams.get("provider");
  const paypalToken = searchParams.get("token");
  const [user, setUser] = useState<{ credits?: number } | null>(null);
  const [loadingPkg, setLoadingPkg] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    if (checkout === "cancel") {
      setMessage("支付已取消");
      return;
    }

    if (checkout !== "success") return;

    if (provider === "paypal" && paypalToken) {
      setCapturing(true);
      fetch("/api/payments/paypal/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ paypalOrderId: paypalToken }),
      })
        .then(async (r) => {
          const data = await r.json();
          if (!r.ok) throw new Error(data.error ?? "支付确认失败");
          setMessage(data.message ?? "支付成功，积分已到账");
          const me = await fetch("/api/auth/me").then((res) => res.json());
          setUser(me.user);
        })
        .catch((err) => {
          setMessage(err instanceof Error ? err.message : "支付确认失败");
        })
        .finally(() => setCapturing(false));
      return;
    }

    setMessage("支付成功，积分已到账（若未刷新请重新进入账户页）");
  }, [checkout, provider, paypalToken]);

  const buy = async (packageType: string) => {
    if (!user) {
      window.location.href = `/login?redirect=/pricing`;
      return;
    }
    setLoadingPkg(packageType);
    setMessage(null);

    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ packageType }),
      });
      const data = await res.json();

      if (data.url) {
        window.location.href = data.url;
        return;
      }
      if (data.devMode) {
        setMessage(data.message);
        const me = await fetch("/api/auth/me").then((r) => r.json());
        setUser(me.user);
        return;
      }
      throw new Error(data.error ?? "购买失败");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "购买失败");
    } finally {
      setLoadingPkg(null);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <h1 className="text-center text-3xl font-bold text-zinc-900">定价</h1>
        <p className="mt-2 text-center text-zinc-600">
          检测 + 风险评分永久免费 · 修复按积分扣费 · 失败自动退还
        </p>

        {message && (
          <div
            className={`mx-auto mt-6 max-w-lg rounded-xl border px-4 py-3 text-center text-sm ${
              message.includes("失败") || message.includes("取消")
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {capturing ? "正在确认 PayPal 支付…" : message}
          </div>
        )}

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h3 className="font-semibold">检测</h3>
            <p className="mt-2 text-3xl font-bold">¥0</p>
            <p className="mt-2 text-sm text-zinc-600">无限次合规检测 + Suppress 风险分</p>
            <Link
              href="/check"
              className="mt-4 inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white hover:bg-zinc-800"
            >
              立即检测
            </Link>
          </div>

          {PACKAGES.map((pkg) => (
            <div
              key={pkg.type}
              className={`rounded-2xl border p-6 ${
                pkg.type === "PRO_MONTHLY"
                  ? "border-orange-300 bg-orange-50 ring-2 ring-orange-200"
                  : "border-zinc-200 bg-white"
              }`}
            >
              <h3 className="font-semibold">{pkg.label}</h3>
              <p className="mt-2 text-3xl font-bold">
                ¥{pkg.priceCny}
                {pkg.mode === "subscription" ? "/月" : ""}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                PayPal 约 ${usdLabel(pkg.type)}
              </p>
              <p className="mt-2 text-sm text-zinc-600">
                {pkg.credits > 0 ? `${pkg.credits} 积分` : "500 SKU 批量审计权限"}
              </p>
              <button
                onClick={() => buy(pkg.type)}
                disabled={loadingPkg === pkg.type}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loadingPkg === pkg.type ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {user ? "购买" : "登录购买"}
              </button>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-sm text-zinc-600">
          <p className="font-medium text-zinc-900">积分消耗说明</p>
          <ul className="mt-2 list-inside list-disc space-y-1">
            <li>Amazon 2000×2000 白底修复：1 积分/张</li>
            <li>Amazon + TikTok Shop 全平台包：2 积分/张</li>
            <li>修复后未过审：积分自动退还</li>
            <li>批量 ZIP 审计：按张数 × 上述单价</li>
          </ul>
        </div>

        <p className="mt-8 text-center text-xs text-zinc-500">
          支付即表示同意{" "}
          <Link href="/terms" className="text-orange-600 hover:underline">
            用户协议与退款说明
          </Link>
          。支付由 PayPal 安全处理（美元计价，约等于所示人民币价格）。
        </p>
      </main>
    </>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <main className="flex flex-1 items-center justify-center py-20 text-zinc-500">
            加载中…
          </main>
        </>
      }
    >
      <PricingContent />
    </Suspense>
  );
}
