"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { post, returnPath } from "@/lib/account-client";

const titles = { login: "登录", register: "注册", "reset-password": "重置密码" };

export default function AuthForm({ mode }: { mode: keyof typeof titles }) {
  const login = mode === "login";
  const register = mode === "register";
  const email = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<"init" | "code" | "submit" | null>("init");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const target = returnPath(location.search, location.origin);
    if (target !== "/account") setNext("?next=" + encodeURIComponent(target));
    setPending(null);
  }, []);

  async function sendCode() {
    if (pending || !email.current?.reportValidity()) return;
    setPending("code");
    setError("");
    setMessage("");
    const result = await post("/api/auth/send-code", {
      email: email.current.value,
      purpose: register ? "register" : "reset_password"
    });
    setPending(null);
    if (!result.ok) setError(result.error);
    else setMessage(register ? "验证码已发送，10 分钟内有效。" : "如该邮箱已注册，验证码已发送，10 分钟内有效。");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setMessage("");
    setPending("submit");
    const result = await post("/api/auth/" + mode, {
      email: form.get("email"),
      password: form.get("password"),
      ...(!login && { code: form.get("code") }),
      ...(register && { name: form.get("nickname") })
    });
    if (!result.ok) {
      setError(result.error);
      setPending(null);
      return;
    }
    window.location.replace(returnPath(location.search, location.origin));
  }

  return (
    <main className="shell auth-shell">
      <h1>{titles[mode]}</h1>
      <noscript>请启用 JavaScript 后再使用账户功能。</noscript>
      <form method="post" onSubmit={submit} aria-busy={pending === "code" || pending === "submit"}>
        <label>QQ 邮箱
          <input ref={email} type="email" name="email" required maxLength={256} autoComplete="email"
            readOnly={pending === "code" || pending === "submit"} onChange={() => setMessage("")} />
        </label>
        {!login && (
          <>
            <div className="verification-row">
              <label>验证码
                <input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                  title="请输入 6 位数字" required autoComplete="one-time-code" />
              </label>
              <button type="button" disabled={!!pending} onClick={sendCode}>
                {pending === "code" ? "正在发送…" : "获取验证码"}
              </button>
            </div>
            <p role="status">{message}</p>
          </>
        )}
        <label>{login || register ? "密码" : "新密码"}
          <input type="password" name="password" required minLength={8} maxLength={256}
            autoComplete={login ? "current-password" : "new-password"} aria-describedby={login ? undefined : "length"} />
          {!login && <small id="length">至少 8 个字符</small>}
        </label>
        {register && (
          <label>昵称<input name="nickname" required maxLength={50} pattern=".*\S.*" autoComplete="nickname" /></label>
        )}
        <button type="submit" disabled={!!pending}>{pending === "submit" ? "正在提交…" : titles[mode]}</button>
        <p role="alert">{error}</p>
      </form>
      <div className="auth-links">
        {login ? <>
          <Link href={"/reset-password" + next} prefetch={false}>忘记密码？</Link>
          <Link href={"/sign-up" + next} prefetch={false}>还没有账号？注册</Link>
        </> : <Link href={"/sign-in" + next} prefetch={false}>{register ? "已有账号？登录" : "返回登录"}</Link>}
      </div>
    </main>
  );
}
