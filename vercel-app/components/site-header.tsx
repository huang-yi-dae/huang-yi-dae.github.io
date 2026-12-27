"use client";

import { usePathname } from "next/navigation";
import AccountMenu from "@/components/account-menu";

export default function SiteHeader() {
  const path = usePathname();
  return (
    <header className="site-header">
      <a className="wordmark" href="/">黄毅 Dae</a>
      <nav aria-label="主导航">
        <a href="/projects" aria-current={path === "/projects" ? "page" : undefined}>Projects</a>
        <a href="/writing" aria-current={path.startsWith("/writing") ? "page" : undefined}>Writing</a>
        <a href="/now" aria-current={path === "/now" ? "page" : undefined}>Now</a>
        <AccountMenu />
      </nav>
    </header>
  );
}
