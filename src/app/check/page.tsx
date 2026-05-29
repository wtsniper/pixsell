import { Header } from "@/components/Header";
import { ComplianceUploader } from "@/components/ComplianceUploader";

export const metadata = {
  title: "合规检测 · PixSell",
  description: "上传 Amazon 主图，自动检测白底、产品占比、尺寸规格",
};

export default function CheckPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">
            Amazon 主图合规检测
          </h1>
          <p className="mt-2 text-zinc-600">
            检测白底、产品占比、尺寸、OCR 文字/水印，输出 Suppress 风险评分与类目专项提示。检测免费无限次。
          </p>
        </div>
        <ComplianceUploader />
      </main>
    </>
  );
}
