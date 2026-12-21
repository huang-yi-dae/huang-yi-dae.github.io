"use client";

import { useRouter } from "next/navigation";
import { notifyAuthChanged } from "@/lib/auth-events";

export default function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    notifyAuthChanged();
    router.push("/");
    router.refresh();
  }
  return <button type="button" onClick={logout}>退出登录</button>;
}
