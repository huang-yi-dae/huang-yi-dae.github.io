"use client";

import { usePathname } from "next/navigation";
import AccountMenu from "@/components/account-menu";

export default function SiteHeader() {
  const path = usePathname();
  return (
    <header className="site-header">
      <a className="wordmark" href="/">Dae</a>
      <nav aria-label="主导航">
        <a href="/projects" aria-current={path === "/projects" ? "page" : undefined}>作品</a>
        <a href="/writing" aria-current={path.startsWith("/writing") ? "page" : undefined}>写作</a>
        <a href="/now" aria-current={path === "/now" ? "page" : undefined}>近况</a>
        <AccountMenu />
      </nav>
    </header>
  );
}
