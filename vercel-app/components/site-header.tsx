"use client";
import Link from "next/link";
import AccountMenu from "@/components/account-menu";
import { useAuthUser } from "@/lib/use-auth-user";

export default function SiteHeader() {
  const user = useAuthUser();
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
