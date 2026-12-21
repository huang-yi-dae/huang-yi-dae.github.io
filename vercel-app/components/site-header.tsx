"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AccountMenu from "@/components/account-menu";
import { AUTH_CHANGED_EVENT } from "@/lib/site";

type User = { name: string; email: string } | null;

export default function SiteHeader() {
  const [user, setUser] = useState<User>(null);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled) setUser(data.user ?? null);
        })
        .catch(() => {
          if (!cancelled) setUser(null);
        });
    };
    load();
    window.addEventListener(AUTH_CHANGED_EVENT, load);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_CHANGED_EVENT, load);
      window.removeEventListener("focus", load);
    };
  }, [pathname]);

  return (
    <header className="site-header">
      <Link className="wordmark" href="/">黄毅 Dae</Link>
      <nav>
        <Link href="/#projects">Projects</Link>
        <Link href="/#writing">Writing</Link>
        <Link href="/#about">About</Link>
        <AccountMenu user={user} />
      </nav>
    </header>
  );
}
