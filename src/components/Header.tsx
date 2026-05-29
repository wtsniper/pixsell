"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ImageIcon, Coins, Menu, X } from "lucide-react";

interface MeUser {
  id: string;
  email: string;
  name: string | null;
  credits?: number;
  unlimitedCredits?: boolean;
}

const NAV_LINKS = [
  { href: "/check", label: "合规检测", desktop: "always" as const },
  { href: "/batch", label: "批量", desktop: "sm" as const },
  { href: "/sourcing", label: "1688", desktop: "sm" as const },
  { href: "/matrix", label: "矩阵", desktop: "lg" as const },
  { href: "/archive", label: "档案", desktop: "sm" as const },
  { href: "/developer", label: "API", desktop: "lg" as const },
  { href: "/pricing", label: "定价", desktop: "always" as const },
];

function desktopLinkClass(desktop: "always" | "sm" | "lg") {
  const base = "text-zinc-600 hover:text-zinc-900";
  if (desktop === "always") return base;
  if (desktop === "sm") return `hidden sm:inline ${base}`;
  return `hidden lg:inline ${base}`;
}

export function Header() {
  const [user, setUser] = useState<MeUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/";
  };

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200 bg-white/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-zinc-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
            <ImageIcon className="h-4 w-4" />
          </span>
          PixSell
        </Link>

        <nav className="hidden items-center gap-3 text-sm md:flex">
          {NAV_LINKS.map(({ href, label, desktop }) => (
            <Link key={href} href={href} className={desktopLinkClass(desktop)}>
              {label}
            </Link>
          ))}
          {!loading && user ? (
            <>
              <Link
                href="/account"
                className="flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-orange-700 hover:bg-orange-100"
              >
                <Coins className="h-3.5 w-3.5" />
                {user.unlimitedCredits ? "∞" : (user.credits ?? 0)} 积分
              </Link>
              <button onClick={logout} className="text-zinc-500 hover:text-zinc-900">
                退出
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-zinc-600 hover:text-zinc-900">
                登录
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-orange-500 px-4 py-1.5 font-medium text-white transition-colors hover:bg-orange-600"
              >
                免费注册
              </Link>
            </>
          )}
        </nav>

        <button
          type="button"
          aria-label={menuOpen ? "关闭菜单" : "打开菜单"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="关闭菜单"
            className="fixed inset-0 top-14 z-40 bg-black/20 md:hidden"
            onClick={() => setMenuOpen(false)}
          />
          <nav className="absolute left-0 right-0 top-14 z-50 border-b border-zinc-200 bg-white px-4 py-4 shadow-lg md:hidden">
            <ul className="space-y-1">
              {NAV_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                      pathname === href
                        ? "bg-orange-50 text-orange-700"
                        : "text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-zinc-100 pt-4">
              {!loading && user ? (
                <div className="space-y-2">
                  <Link
                    href="/account"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg bg-orange-50 px-3 py-2.5 text-sm font-medium text-orange-700"
                  >
                    <Coins className="h-4 w-4" />
                    我的账户 · {user.unlimitedCredits ? "∞" : (user.credits ?? 0)} 积分
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm text-zinc-700 hover:bg-zinc-50"
                  >
                    通知设置
                  </Link>
                  <button
                    onClick={logout}
                    className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-zinc-500 hover:bg-zinc-50"
                  >
                    退出登录
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg border border-zinc-200 px-3 py-2.5 text-center text-sm font-medium text-zinc-700"
                  >
                    登录
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg bg-orange-500 px-3 py-2.5 text-center text-sm font-medium text-white"
                  >
                    免费注册
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
