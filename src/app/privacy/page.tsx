import Link from "next/link";
import { Header } from "@/components/Header";

export const metadata = {
  title: "隐私政策 · PixSell",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-zinc-900">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-zinc-600">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold text-zinc-900">隐私政策</h1>
        <p className="mt-2 text-sm text-zinc-500">最后更新：2026 年 6 月</p>

        <p className="mt-6 text-sm leading-relaxed text-zinc-600">
          PixSell 运营网站 pixsell.aigcroom.shop，为中国跨境卖家提供主图合规检测与修复服务。
        </p>

        <Section title="1. 我们收集的信息">
          <ul className="list-disc space-y-2 pl-5">
            <li>账户信息：邮箱、昵称、加密后的密码</li>
            <li>上传内容：您主动上传的产品主图及检测结果</li>
            <li>使用数据：积分消耗、检测/修复记录、支付订单</li>
            <li>技术信息：IP、浏览器类型、访问时间</li>
          </ul>
        </Section>

        <Section title="2. 信息用途">
          <ul className="list-disc space-y-2 pl-5">
            <li>提供合规检测、白底修复、档案存档</li>
            <li>账户认证、积分计费、支付履约</li>
            <li>发送验证码与规则变更通知</li>
            <li>改进产品与防止滥用</li>
          </ul>
        </Section>

        <Section title="3. 图片存储">
          <p>
            上传图片存储于云存储（如 Cloudflare R2），用于检测、修复与档案下载。
            我们不会将您的图片用于公开展示或出售给第三方。
          </p>
        </Section>

        <Section title="4. 第三方服务">
          <p>Stripe（支付）、Resend/SMTP（邮件）、Neon（数据库）、Remove.bg（可选抠图）、Vercel（托管）。</p>
        </Section>

        <Section title="5. 联系我们">
          <p>
            邮箱：<a href="mailto:123701135@qq.com" className="text-orange-600 hover:underline">123701135@qq.com</a>
          </p>
        </Section>

        <p className="mt-10 text-sm">
          <Link href="/terms" className="text-orange-600 hover:underline">
            用户协议与退款说明 →
          </Link>
        </p>
      </main>
    </>
  );
}
