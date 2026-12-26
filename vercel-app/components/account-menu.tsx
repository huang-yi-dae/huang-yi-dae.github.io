"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { bindDisclosure } from "@/lib/disclosure.mjs";
import LogoutButton from "@/components/logout-button";

type User = { name: string; email: string };

export default function AccountMenu() {
  const menuRef = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  const previous = useRef(path);
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    const menu = menuRef.current!;
    if (previous.current !== path) {
      menu.open = false;
      previous.current = path;
      setUser(null);
      setState("idle");
    }
    const unbind = bindDisclosure(menu);
    let controller: AbortController | undefined;
    function check() {
      controller?.abort();
      if (!menu.open) return;
      controller = new AbortController();
      const { signal } = controller;
      setState("loading");
      fetch("/api/auth/me", { signal, cache: "no-store" })
        .then(response => {
          if (!response.ok) throw new Error("Account unavailable");
          return response.json();
        })
        .then(data => {
          if (signal.aborted) return;
          setUser(data.user ?? null);
          setState("ready");
        })
        .catch(() => { if (!signal.aborted) setState("error"); });
    }
    menu.addEventListener("toggle", check);
    if (menu.open) check();
    return () => {
      controller?.abort();
      menu.removeEventListener("toggle", check);
      unbind();
    };
  }, [path]);

  return (
    <details ref={menuRef} className="account-menu" id="account-menu-details">
      <summary id="account-menu-summary" aria-label="账户菜单" title="账户菜单">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <circle cx="12" cy="9" r="3" />
          <path d="M5.7 18.5a6.8 6.8 0 0 1 12.6 0" />
        </svg>
      </summary>
      <div className="account-popover" id="account-menu-popover" aria-busy={state === "loading"}>
        <div className="popover-user-info">
          <span className="popover-user-name">{user?.name || "黄毅 Dae · 个人空间"}</span>
          <span className="popover-user-email" role="status">
            {state === "error" ? "暂时无法读取账户，重新打开菜单可重试。" :
              user?.email || "登录后可收藏文章、管理个人资料"}
          </span>
        </div>
        {user ? (
          <>
            <Link className="popover-link" href="/account" prefetch={false}>个人中心</Link>
            <Link className="popover-link" href="/account/settings" prefetch={false}>账号设置</Link>
            <LogoutButton />
          </>
        ) : (
          <>
            <Link className="popover-link" href="/sign-in" prefetch={false}>登录</Link>
            <Link className="menu-primary" href="/sign-up" prefetch={false}>注册账号</Link>
          </>
        )}
      </div>
    </details>
  );
}
