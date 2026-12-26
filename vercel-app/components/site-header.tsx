"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import AccountMenu from "@/components/account-menu";
type User = { name: string; email: string } | null;
export default function SiteHeader() {
  const pathname=usePathname();
  const [user, setUser] = useState<User>(null);
  useEffect(() => {
    fetch("/api/auth/me").then((res) => res.json()).then((data) => setUser(data.user ?? null)).catch(() => setUser(null));
  }, []);
  return <header className="site-header"><Link className="wordmark" href="/">黄毅 Dae</Link><nav><Link href="/projects" aria-current={pathname==="/projects"?"page":undefined}>Projects</Link><Link href="/writing" aria-current={pathname.startsWith("/writing")?"page":undefined}>Writing</Link><Link href="/now" aria-current={pathname==="/now"?"page":undefined}>Now</Link><AccountMenu user={user} /></nav></header>;
}
