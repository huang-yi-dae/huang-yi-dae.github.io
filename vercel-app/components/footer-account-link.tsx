"use client";

import { useAuthUser } from "@/lib/use-auth-user";

export default function FooterAccountLink() {
  const user = useAuthUser();
  return (
    <a className="only-mobile" href={user ? "/account" : "/sign-in"}>
      {user ? "我的账户" : "登录 / 注册"}
    </a>
  );
}
