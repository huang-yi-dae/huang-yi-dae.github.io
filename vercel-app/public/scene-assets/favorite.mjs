// The article itself is static. Session-specific state lives only in this control.
export function initFavorite(root) {
  const button = root.querySelector("button");
  const status = root.querySelector('[role="status"]');
  const endpoint = `/api/articles/${root.dataset.article}/favorite`;
  const labels = {
    checking: "读取收藏…", guest: "登录后收藏", saved: "取消收藏", available: "收藏文章",
    saving: "更新中…", unknown: "重试读取"
  };
  let state, request;

  function set(next, message = "") {
    state = next;
    button.textContent = labels[next];
    button.disabled = next === "checking" || next === "saving";
    status.classList.toggle("sr-only", next !== "unknown");
    status.textContent = message;
  }
  function signIn() {
    location.assign("/sign-in?next=" + encodeURIComponent(location.pathname + location.search + location.hash));
  }
  async function update(write = false) {
    request?.abort();
    const controller = request = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    set(write ? "saving" : "checking");
    try {
      const response = await fetch(endpoint, {
        method: write ? "POST" : "GET", cache: "no-store", signal: controller.signal
      });
      if (request !== controller) return;
      if (write && response.status === 401) return signIn();
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (request !== controller) return;
      if (!write && data.loggedIn === false) return set("guest");
      if ((!write && data.loggedIn !== true) || typeof data.favorited !== "boolean") throw new Error();
      const message = data.favorited ? "已收藏。" : "已取消收藏。";
      set(data.favorited ? "saved" : "available", write ? message : "");
    } catch {
      // A lost write response is ambiguous. Always read again before toggling.
      if (request === controller) set("unknown", write ? "未能确认结果，请重新读取收藏。" : "暂时无法读取收藏，请重试。");
    } finally {
      clearTimeout(timeout);
    }
  }
  button.addEventListener("click", () => {
    if (button.disabled) return;
    if (state === "guest") return signIn();
    update(state !== "unknown");
  });
  window.addEventListener("pageshow", event => { if (event.persisted) update(); });
  update();
}
