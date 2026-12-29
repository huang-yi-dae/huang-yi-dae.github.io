"use client";

import { useState } from "react";
import { post } from "@/lib/account-client";

export default function LogoutButton() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function logout() {
    if (pending) return;
    setPending(true);
    setError("");
    const result = await post("/api/auth/logout");
    if (result.ok) window.location.replace("/");
    else {
      setPending(false);
      setError(result.error);
    }
  }

  return <>
    <button type="button" disabled={pending} onClick={logout}>{pending ? "正在退出…" : "退出登录"}</button>
    {error && <p role="alert">{error}</p>}
  </>;
}
