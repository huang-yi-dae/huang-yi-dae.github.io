"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { post, signInLink } from "@/lib/account-client";

interface Profile {
  lastName: string;
  nickname: string;
  handle: string;
}

export default function ProfileSettingsForm({ profile }: { profile: Profile | null }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const handle = event.currentTarget.elements.namedItem("handle") as HTMLInputElement;
    setPending(true);
    setError("");
    setMessage("");
    const result = await post("/api/profile", {
      lastName: form.get("lastName"), nickname: form.get("nickname"), handle: form.get("handle")
    });
    if (!result.ok && result.status === 401) return window.location.replace(signInLink());
    setPending(false);
    if (!result.ok) return setError(result.error);
    if (result.body.handle) handle.value = result.body.handle;
    setMessage("设置已保存。");
    router.refresh();
  }

  return (
    <form method="post" onSubmit={submit} onChange={() => setMessage("")} aria-busy={pending}>
      <label>姓
        <input name="lastName" autoComplete="family-name" defaultValue={profile?.lastName === "未填写" ? "" : profile?.lastName}
          maxLength={50} readOnly={pending} required />
      </label>
      <label>昵称
        <input name="nickname" defaultValue={profile?.nickname} autoComplete="nickname" maxLength={50} readOnly={pending} required />
      </label>
      <label>公开账号
        <input name="handle" defaultValue={profile?.handle} pattern={String.raw`[a-zA-Z0-9][a-zA-Z0-9_\-]{2,29}`}
          minLength={3} maxLength={30} autoComplete="username" aria-describedby="format" readOnly={pending} required />
      </label>
      <small id="format">3–30 个字符，字母或数字开头，可含下划线和短横线。首次修改不限时间，此后每个自然月最多修改一次。</small>
      <button disabled={pending}>{pending ? "保存中…" : "保存设置"}</button>
      <p role="status">{message}</p>
      <p role="alert">{error}</p>
    </form>
  );
}
