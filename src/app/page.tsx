import Link from "next/link";
import { Header } from "@/components/Header";
import { PACKAGES } from "@/lib/stripe/packages";
import { CreditPackage } from "@/lib/constants";
import {
  Zap,
  Shield,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";

const FEATURES = [
  {
    icon: Shield,
    title: "合规检测 + Suppress 风险评分",
    desc: "白底、占比、尺寸、OCR 文字检测，0–100 风险分，免费无限次",
  },
  {
    icon: ShieldAlert,
    title: "类目专项规则",
    desc: "鞋靴角度、服装模特、3C 认证等类目提示，降低 listing 被处理概率",
  },
  {
    icon: Zap,
    title: "一键修复 · 多平台导出",
    desc: "Amazon 2000² + TikTok Shop 800²，1–2 积分/张，修复失败自动退积分",
  },
];

export default function HomePage() {
  return (
    <>
      <Header />
      <main>
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center rounded-full bg-orange-100 px-3 py-1 text-sm font-medium text-orange-700">
              中国跨境卖家 · Listing 视觉合规工作台
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
              主图过审保险
              <span className="block text-orange-500">检测免费 · 修复按张计费</span>
            </h1>
            <p className="mt-6 text-lg leading-8 text-zinc-600">
              上传 Amazon 主图，秒级出中文合规报告与 Suppress 风险评分。
              OCR 检测文字/水印/中文，一键修复白底并导出 Amazon + TikTok Shop 尺寸。
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/check"
                className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-8 py-3 text-base font-semibold text-white shadow-lg shadow-orange-500/25 hover:bg-orange-600 transition-colors"
              >
                免费检测主图
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 rounded-full border border-zinc-300 px-6 py-3 text-base font-medium text-zinc-700 hover:bg-zinc-50"
              >
                查看定价
              </Link>
              <span className="text-sm text-zinc-500">检测无限免费 · 无需注册</span>
            </div>
          </div>
        </section>

        <section className="border-t border-zinc-100 bg-zinc-50 py-16">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 sm:grid-cols-3 sm:px-6">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl bg-white p-6 shadow-sm border border-zinc-100">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100">
                  <Icon className="h-5 w-5 text-orange-600" />
                </div>
                <h3 className="font-semibold text-zinc-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="text-center text-2xl font-bold text-zinc-900">定价</h2>
          <p className="mt-2 text-center text-sm text-zinc-500">
            检测 + 风险评分永久免费 · 修复按积分扣费
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h3 className="font-semibold text-zinc-900">检测</h3>
              <p className="mt-2 text-2xl font-bold">¥0</p>
              <p className="mt-2 text-sm text-zinc-600">无限次合规检测 + Suppress 风险评分</p>
            </div>
            {PACKAGES.map((plan) => (
              <div
                key={plan.type}
                className={`rounded-2xl border p-6 ${
                  plan.type === CreditPackage.PRO_MONTHLY
                    ? "border-orange-300 bg-orange-50 ring-2 ring-orange-200"
                    : "border-zinc-200 bg-white"
                }`}
              >
                <h3 className="font-semibold text-zinc-900">{plan.label}</h3>
                <p className="mt-2 text-2xl font-bold">
                  ¥{plan.priceCny}
                  {plan.mode === "subscription" ? "/月" : ""}
                </p>
                <p className="mt-2 text-sm text-zinc-600">
                  {plan.credits > 0 ? `${plan.credits} 积分` : "500 SKU 批量审计权限"}
                </p>
                {plan.credits > 0 && (
                  <p className="mt-1 text-xs text-zinc-400">
                    全平台导出（Amazon+TTS）2 积分/张
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 text-sm font-medium text-orange-600 hover:text-orange-700"
            >
              查看完整定价与购买
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
