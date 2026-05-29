"use client";

import { useState, useEffect } from "react";

export default function MathCaptcha({
  onVerify,
}: {
  onVerify: (token: string, answer: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [token, setToken] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchCaptcha = async () => {
    setLoading(true);
    setAnswer("");
    try {
      const res = await fetch("/api/auth/captcha");
      const data = await res.json();
      setQuestion(data.question);
      setToken(data.token);
      onVerify(data.token, "");
    } catch {
      setQuestion("加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCaptcha();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
      <p className="text-xs text-orange-800 font-medium mb-2">安全验证，请计算：</p>
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-lg font-bold text-zinc-800 bg-white border border-zinc-200 rounded-md px-4 py-2 font-mono min-w-[100px] text-center select-none">
          {loading ? "..." : question}
        </span>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={answer}
          onChange={(e) => {
            const val = e.target.value.replace(/[^\d-]/g, "");
            setAnswer(val);
            onVerify(token, val);
          }}
          placeholder="答案"
          className="w-24 px-3 py-2 border border-zinc-300 rounded-lg text-center text-lg font-bold bg-white focus:ring-2 focus:ring-orange-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={fetchCaptcha}
          className="text-orange-600 text-xs hover:underline whitespace-nowrap"
        >
          换一题
        </button>
      </div>
    </div>
  );
}
