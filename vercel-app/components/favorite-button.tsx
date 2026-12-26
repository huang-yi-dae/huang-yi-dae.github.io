"use client";

import { useEffect, useState } from "react";
import { post, signInLink } from "@/lib/account-client";

type State = "idle" | "checking" | "guest" | "saved" | "available" | "saving" | "unknown";
const label = {
  idle: "收藏文章", checking: "读取收藏…", guest: "登录后收藏", saved: "取消收藏", available: "收藏文章",
  saving: "更新中…", unknown: "重试读取"
};

export default function FavoriteButton({ slug }: { slug: string }) {
  const endpoint = `/api/articles/${slug}/favorite`;
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    function restore(event: PageTransitionEvent) {
      if (event.persisted) setRetry(value => value + 1);
    }
    setState("checking");
    setMessage("");
    fetch(endpoint, { cache: "no-store", signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!signal.aborted) setState(!data.loggedIn ? "guest" : data.favorited ? "saved" : "available");
      })
      .catch(() => {
        if (signal.aborted) return;
        setState("unknown");
        setMessage("暂时无法读取收藏，请重试。");
      });
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", restore);
    };
  }, [endpoint, retry]);

  const busy = state === "idle" || state === "checking" || state === "saving";
  async function toggle() {
    if (busy) return;
    if (state === "unknown") return setRetry(value => value + 1);
    if (state === "guest") return window.location.assign(signInLink());
    setState("saving");
    setMessage("");
    const result = await post(endpoint);
    if (!result.ok && result.status === 401) return window.location.assign(signInLink());
    if (!result.ok || typeof result.body.favorited !== "boolean") {
      // A lost response may still have changed the server. Re-read before another toggle.
      setState("unknown");
      setMessage("未能确认结果，请重新读取收藏。");
      return;
    }
    setState(result.body.favorited ? "saved" : "available");
    setMessage(result.body.favorited ? "已收藏。" : "已取消收藏。");
  }

  return (
    <div className="article-favorite">
      <button type="button" disabled={busy} onClick={toggle}>{label[state]}</button>
      <p role="status" className={state === "unknown" ? undefined : "sr-only"}>{message}</p>
    </div>
  );
}
