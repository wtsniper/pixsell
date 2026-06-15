import Link from "next/link";
import { Header } from "@/components/Header";

export const metadata = {
  title: "用户协议与退款说明 · PixSell",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-zinc-600">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold text-zinc-900">用户协议与退款说明</h1>
        <p className="mt-2 text-sm text-zinc-500">最后更新：2026 年 6 月</p>

        <Section title="服务说明">
          <p>
            PixSell 提供主图合规检测（免费）与白底修复/导出（按积分计费）。
            检测结果仅供参考，不构成 Amazon 官方审核结论。
          </p>
        </Section>

        <Section title="积分规则">
          <ul className="list-disc space-y-2 pl-5">
            <li>注册赠送 10 积分（以网站公示为准）</li>
            <li>Amazon 修复 1 积分/张；全平台 2 积分/张</li>
            <li>修复后未过合规复检：自动退还当次积分</li>
          </ul>
        </Section>

        <Section title="修复能力边界">
          <p>带大段文案、水印、场景图的素材可能无法一键修到达标，积分仍会退还。此类素材建议重拍或 PS 处理。</p>
        </Section>

        <Section title="退款政策">
          <ul className="list-disc space-y-2 pl-5">
            <li>修复失败：退还积分（非现金）</li>
            <li>积分包：7 天内未使用部分可申请退款，联系 123701135@qq.com</li>
            <li>订阅：可取消续费；已生效当月原则上不退款</li>
          </ul>
        </Section>

        <Section title="支付">
          <p>
            由 PayPal 处理（美元计价）。Pro/Business 为 30 天权益包，到期需重新购买。
            价格以定价页为准。继续使用即表示同意本协议。
          </p>
        </Section>

        <p className="mt-10 text-sm">
          <Link href="/privacy" className="text-orange-600 hover:underline">
            隐私政策 →
          </Link>
        </p>
      </main>
    </>
  );
}
