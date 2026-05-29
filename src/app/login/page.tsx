"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/Header";
import MathCaptcha from "@/components/MathCaptcha";

function LoginForm() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/check";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [lockedOut, setLockedOut] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password, captchaToken, captchaAnswer }),
      });
      const data = await res.json();

      if (res.ok) {
        window.location.href = redirect;
        return;
      }

      setError(data.error ?? "登录失败");
      if (data.lockedOut) setLockedOut(true);
      if (data.attemptsLeft !== undefined) setAttemptsLeft(data.attemptsLeft);
    } catch {
      setError("登录失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-zinc-900 text-center">登录 PixSell</h1>
          <p className="mt-2 text-sm text-zinc-500 text-center">登录后使用积分修复主图</p>

          {lockedOut ? (
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-center text-sm">
              <p className="font-medium text-red-700">账号已临时锁定</p>
              <p className="mt-1 text-red-600">连续失败 10 次，请 30 分钟后再试或重置密码</p>
              <Link href="/forgot-password" className="mt-3 inline-block text-orange-600 hover:underline">
                重置密码 →
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700">邮箱</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-zinc-700">密码</label>
                  <Link href="/forgot-password" className="text-xs text-orange-600 hover:underline">
                    忘记密码？
                  </Link>
                </div>
                <div className="relative mt-1">
                  <input
                    type={showPw ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2.5 pr-12 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400"
                  >
                    {showPw ? "隐藏" : "显示"}
                  </button>
                </div>
              </div>

              <MathCaptcha onVerify={(tok, ans) => { setCaptchaToken(tok); setCaptchaAnswer(ans); }} />

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                  {attemptsLeft !== null && attemptsLeft > 0 && (
                    <span className="block text-xs text-red-500 mt-0.5">
                      还剩 {attemptsLeft} 次尝试机会
                    </span>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !captchaAnswer}
                className="w-full rounded-lg bg-orange-500 py-2.5 font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? "登录中…" : "登录"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-zinc-600">
            还没有账号？{" "}
            <Link
              href={`/register${redirect !== "/check" ? `?redirect=${encodeURIComponent(redirect)}` : ""}`}
              className="text-orange-600 hover:underline font-medium"
            >
              免费注册领 10 积分
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">加载中…</div>}>
      <LoginForm />
    </Suspense>
  );
}
