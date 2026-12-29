/** Keep the original reading location through sign-in, sign-up and password recovery. */
export function returnPath(search: string, origin: string) {
  const value = new URLSearchParams(search).get("next");
  if (value?.startsWith("/") && !value.startsWith("//")) {
    try {
      const url = new URL(value, origin);
      if (url.origin === origin && !url.pathname.startsWith("//")) {
        return url.pathname + url.search + url.hash;
      }
    } catch { /* Malformed paths use the account landing page. */ }
  }
  return "/account";
}

export function signInLink() {
  return "/sign-in?next=" + encodeURIComponent(location.pathname + location.search + location.hash);
}

type Reply = { error?: string; favorited?: boolean; handle?: string };

export async function post(path: string, data?: Record<string, FormDataEntryValue | null>) {
  try {
    const response = await fetch(path, {
      method: "POST",
      signal: AbortSignal.timeout?.(30000),
      ...(data && { headers: { "content-type": "application/json" }, body: JSON.stringify(data) })
    });
    const body: Reply | null = await response.json().catch(() => null);
    if (!response.ok || !body) {
      return { ok: false, status: response.status, error: body?.error || "暂时无法完成操作，请稍后重试。" } as const;
    }
    return { ok: true, body } as const;
  } catch {
    return { ok: false, status: 0, error: "无法连接到网站，请检查网络后重试。" } as const;
  }
}
