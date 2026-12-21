"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AUTH_CHANGED_EVENT } from "@/lib/site";

export default function FooterAccountLink() {
  const [signedIn, setSignedIn] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/auth/me")
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled) setSignedIn(Boolean(data.user));
        })
        .catch(() => {
          if (!cancelled) setSignedIn(false);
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
    <a className="only-mobile" href={signedIn ? "/account" : "/sign-in"}>
      {signedIn ? "我的账户" : "登录 / 注册"}
    </a>
  );
}
