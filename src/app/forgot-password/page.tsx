"use client";

import Link from "next/link";
import { useState } from "react";
import { Header } from "@/components/Header";
import MathCaptcha from "@/components/MathCaptcha";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [devCode, setDevCode] = useState("");

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevCode("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "发送失败");
        return;
      }
      setMessage(data.message);
      if (data.devCode) setDevCode(data.devCode);
      setStep("reset");
    } catch {
      setError("发送失败");
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (password !== confirm) {
      setError("两次密码不一致");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, password, captchaToken, captchaAnswer }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "重置失败");
        return;
      }
      setMessage(data.message);
      setTimeout(() => { window.location.href = "/login"; }, 1500);
    } catch {
      setError("重置失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-zinc-900 text-center">重置密码</h1>
          <p className="mt-2 text-sm text-zinc-500 text-center">
            {step === "email" ? "我们将向您的邮箱发送 6 位验证码" : "输入验证码并设置新密码"}
          </p>

          {step === "email" ? (
            <form onSubmit={sendCode} className="mt-8 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700">邮箱</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-orange-500 py-2.5 font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? "发送中…" : "发送重置验证码"}
              </button>
            </form>
          ) : (
            <form onSubmit={reset} className="mt-8 space-y-4">
              <p className="text-sm text-zinc-600">验证码已发送至 <strong>{email}</strong></p>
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
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-center font-mono text-lg tracking-widest"
                  maxLength={6}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">新密码</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-700">确认密码</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5"
                />
              </div>
              <MathCaptcha onVerify={(tok, ans) => { setCaptchaToken(tok); setCaptchaAnswer(ans); }} />
              {error && <p className="text-sm text-red-600">{error}</p>}
              {message && <p className="text-sm text-emerald-700">{message}</p>}
              <button
                type="submit"
                disabled={loading || !captchaAnswer || code.length !== 6}
                className="w-full rounded-lg bg-orange-500 py-2.5 font-medium text-white hover:bg-orange-600 disabled:opacity-50"
              >
                {loading ? "更新中…" : "重置密码"}
              </button>
              <button
                type="button"
                onClick={() => setStep("email")}
                className="w-full text-sm text-zinc-500 hover:text-zinc-700"
              >
                ← 更换邮箱
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-zinc-600">
            <Link href="/login" className="text-orange-600 hover:underline font-medium">返回登录</Link>
          </p>
        </div>
      </main>
    </>
  );
}
