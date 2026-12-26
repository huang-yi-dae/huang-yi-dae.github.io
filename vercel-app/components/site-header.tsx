"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AccountMenu from "@/components/account-menu";

export default function SiteHeader() {
  const path = usePathname();
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" prefetch={false}>黄毅 Dae</Link>
      <nav aria-label="主导航">
        <Link href="/projects" prefetch={false} aria-current={path === "/projects" ? "page" : undefined}>Projects</Link>
        <Link href="/writing" prefetch={false} aria-current={path.startsWith("/writing") ? "page" : undefined}>Writing</Link>
        <Link href="/now" prefetch={false} aria-current={path === "/now" ? "page" : undefined}>Now</Link>
        <AccountMenu />
      </nav>
    </header>
  );
}
