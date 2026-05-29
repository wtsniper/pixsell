"use client";

import { useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { Key, Copy, Trash2 } from "lucide-react";

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
}

export default function DeveloperPage() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    fetch("/api/api-keys", { credentials: "include" })
      .then(async (r) => {
        if (r.status === 403) throw new Error("需要 Business 订阅");
        if (r.status === 401) {
          window.location.href = "/login?redirect=/developer";
          return null;
        }
        return r.json();
      })
      .then((d) => d && setKeys(d.keys))
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    const res = await fetch("/api/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error);
      return;
    }
    setNewKey(data.key);
    setName("");
    load();
  };

  const revoke = async (keyId: string) => {
    await fetch("/api/api-keys", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ keyId }),
    });
    load();
  };

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-zinc-900">开发者 API</h1>
        <p className="mt-2 text-zinc-600">B2B 白标 API，Business 订阅可用。</p>

        <div className="mt-8 rounded-2xl border border-zinc-200 bg-zinc-50 p-6 text-sm">
          <p className="font-medium">端点</p>
          <ul className="mt-2 space-y-1 font-mono text-xs text-zinc-700">
            <li>POST /api/v1/compliance/check</li>
            <li>POST /api/v1/fix/white-bg</li>
            <li>POST /api/bot/wechat（企微/Webhook）</li>
          </ul>
          <p className="mt-3 text-zinc-500">Header: Authorization: Bearer pxs_...</p>
        </div>

        {error && <div className="mt-4 text-red-600">{error}</div>}

        <div className="mt-6 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Key 名称，如 ERP-领星"
            className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
          <button onClick={create} className="rounded-lg bg-orange-500 px-4 py-2 text-sm text-white">
            创建 Key
          </button>
        </div>

        {newKey && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
            <p className="font-medium text-amber-900">新 Key（仅显示一次）</p>
            <code className="mt-2 block break-all">{newKey}</code>
            <button
              onClick={() => navigator.clipboard.writeText(newKey)}
              className="mt-2 inline-flex items-center gap-1 text-orange-600"
            >
              <Copy className="h-3.5 w-3.5" /> 复制
            </button>
          </div>
        )}

        <ul className="mt-8 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div className="flex items-center gap-2">
                <Key className="h-4 w-4 text-zinc-400" />
                <span>{k.name}</span>
                <span className="text-zinc-400">{k.keyPrefix}…</span>
              </div>
              <button onClick={() => revoke(k.id)} className="text-red-500">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
