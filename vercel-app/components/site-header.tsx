"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AccountMenu from "@/components/account-menu";
type User = { name: string; email: string } | null;
export default function SiteHeader() {
  const [user, setUser] = useState<User>(null);
  useEffect(() => {
    fetch("/api/auth/me").then((res) => res.json()).then((data) => setUser(data.user ?? null)).catch(() => setUser(null));
  }, []);
  return <header className="site-header"><Link className="wordmark" href="/">黄毅 Dae</Link><nav><Link href="/#projects">Projects</Link><Link href="/#writing">Writing</Link><Link href="/#about">About</Link><AccountMenu user={user} /></nav></header>;
}
