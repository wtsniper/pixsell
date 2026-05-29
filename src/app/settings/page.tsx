"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";

export default function SettingsPage() {
  const [ruleAlertEmail, setRuleAlertEmail] = useState(true);
  const [wechatNotifyToken, setWechatNotifyToken] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/settings", { credentials: "include" })
      .then(async (r) => {
        if (r.status === 401) window.location.href = "/login?redirect=/settings";
        return r.json();
      })
      .then((d) => {
        if (d?.settings) {
          setRuleAlertEmail(d.settings.ruleAlertEmail);
          setWechatNotifyToken(d.settings.wechatNotifyToken ?? "");
        }
      });
  }, []);

  const save = async () => {
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ ruleAlertEmail, wechatNotifyToken }),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-lg px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">通知设置</h1>
        <div className="mt-8 space-y-4 rounded-2xl border border-zinc-200 p-6">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={ruleAlertEmail}
              onChange={(e) => setRuleAlertEmail(e.target.checked)}
            />
            Amazon 规则变更时邮件通知
          </label>
          <div>
            <label className="text-sm font-medium">企微 Bot Token（可选）</label>
            <input
              value={wechatNotifyToken}
              onChange={(e) => setWechatNotifyToken(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              placeholder="与 WECHAT_BOT_TOKEN 配合使用"
            />
          </div>
          <button onClick={save} className="rounded-lg bg-orange-500 px-4 py-2 text-sm text-white">
            保存
          </button>
          {saved && <span className="ml-2 text-sm text-emerald-600">已保存</span>}
        </div>
      </main>
    </>
  );
}
