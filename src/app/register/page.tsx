"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/Header";

function RegisterForm() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/check";

  const [step, setStep] = useState<"form" | "verify">("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [devCode, setDevCode] = useState("");

  const startCountdown = () => {
    setCountdown(60);
    const t = setInterval(() => {
      setCountdown((n) => {
        if (n <= 1) { clearInterval(t); return 0; }
        return n - 1;
      });
    }, 1000);
  };

  const sendCode = async () => {
    setError("");
    if (!name.trim() || name.trim().length < 2) {
      setError("昵称至少 2 个字符");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("邮箱格式不正确");
      return;
    }
    if (password.length < 6 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setError("密码需 6 位以上，包含字母和数字");
      return;
    }
    if (password !== confirm) {
      setError("两次密码不一致");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/send-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "发送失败");
        return;
      }
      setStep("verify");
      startCountdown();
      if (data.devCode) setDevCode(data.devCode);
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  };

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const verifyRes = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      if (!verifyRes.ok) {
        const d = await verifyRes.json();
        setError(d.error ?? "验证码错误");
        setLoading(false);
        return;
      }

      const regRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, password, verificationCode: code }),
      });
      const regData = await regRes.json();
      if (!regRes.ok) {
        setError(regData.error ?? "注册失败");
        return;
      }
      window.location.href = redirect;
    } catch {
      setError("注册失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-zinc-900 text-center">注册 PixSell</h1>
          <p className="mt-2 text-sm text-zinc-500 text-center">
            注册即送 <strong className="text-orange-600">10 积分</strong>
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {step === "form" ? (
            <div className="mt-8 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700">昵称</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  placeholder="您的称呼"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">邮箱</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">密码</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">确认密码</label>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
              <button
                type="button"
                onClick={sendCode}
                disabled={loading}
                className="w-full rounded-lg bg-orange-500 py-2.5 font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? "发送中…" : "发送邮箱验证码"}
              </button>
            </div>
          ) : (
            <form onSubmit={register} className="mt-8 space-y-4">
              <p className="text-sm text-zinc-600">
                验证码已发送至 <strong>{email}</strong>
              </p>
              {devCode && (
                <p className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-2">
                  开发模式验证码：<strong>{devCode}</strong>
                </p>
              )}
              <div>
                <label className="block text-sm font-medium text-zinc-700">6 位验证码</label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-center font-mono text-lg tracking-widest focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  placeholder="000000"
                  maxLength={6}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="w-full rounded-lg bg-orange-500 py-2.5 font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? "注册中…" : "验证并完成注册"}
              </button>
              <button
                type="button"
                disabled={countdown > 0 || loading}
                onClick={sendCode}
                className="w-full text-sm text-zinc-500 hover:text-zinc-700 disabled:opacity-50"
              >
                {countdown > 0 ? `${countdown}s 后可重新发送` : "重新发送验证码"}
              </button>
              <button
                type="button"
                onClick={() => setStep("form")}
                className="w-full text-sm text-zinc-400 hover:text-zinc-600"
              >
                ← 修改注册信息
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-zinc-600">
            已有账号？{" "}
            <Link href={`/login?redirect=${encodeURIComponent(redirect)}`} className="text-orange-600 hover:underline font-medium">
              登录
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">加载中…</div>}>
      <RegisterForm />
    </Suspense>
  );
}
