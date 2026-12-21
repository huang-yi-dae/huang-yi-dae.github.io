"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AUTH_CHANGED_EVENT } from "@/lib/site";

export type AuthUser = { name: string; email: string } | null;

export function useAuthUser() {
  const [user, setUser] = useState<AuthUser>(null);
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let appliedId = 0;

    const load = async () => {
      const id = ++requestId;
      try {
        const response = await fetch("/api/auth/me");
        if (!response.ok) return;
        const data = await response.json();
        if (!active || id <= appliedId) return;
        if (!data || typeof data !== "object" || !("user" in data)) return;
        appliedId = id;
        setUser(data.user ?? null);
      } catch {
        // Keep the last known session UI when a refresh fails.
      }
    };

    void load();
    window.addEventListener(AUTH_CHANGED_EVENT, load);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener(AUTH_CHANGED_EVENT, load);
      window.removeEventListener("focus", load);
    };
  }, [pathname]);

  return user;
}
