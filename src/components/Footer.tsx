import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-200 bg-zinc-50 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 text-center text-sm text-zinc-500 sm:flex-row sm:justify-between sm:text-left">
        <div>
          <p className="font-medium text-zinc-700">PixSell</p>
          <p className="mt-1">跨境 Listing 视觉合规工作台</p>
        </div>
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          <Link href="/check" className="hover:text-zinc-900">
            合规检测
          </Link>
          <Link href="/pricing" className="hover:text-zinc-900">
            定价
          </Link>
          <Link href="/privacy" className="hover:text-zinc-900">
            隐私政策
          </Link>
          <Link href="/terms" className="hover:text-zinc-900">
            用户协议
          </Link>
          <a
            href="https://aigcroom.shop"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-zinc-900"
          >
            AIGC Room
          </a>
        </nav>
      </div>
      <p className="mt-6 text-center text-xs text-zinc-400">
        © {new Date().getFullYear()} PixSell · pixsell.aigcroom.shop
      </p>
    </footer>
  );
}
