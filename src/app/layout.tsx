import type { Metadata } from "next";
import { Noto_Sans_SC } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const notoSans = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto",
});

export const metadata: Metadata = {
  title: "PixSell — 跨境主图合规检测与修复",
  description:
    "专为中国跨境卖家设计的 Amazon 主图合规检测与修复工具。免费检测白底、占比、OCR 文字与 Suppress 风险分，一键修复并导出 Amazon + TikTok Shop 尺寸。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${notoSans.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-white font-sans text-zinc-900 antialiased">
        <div className="flex flex-1 flex-col">{children}</div>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
