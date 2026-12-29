// A native disclosure still works before hydration and with JavaScript disabled.
export function bindDisclosure(details) {
  if (!details) return () => {};
  const summary = details.querySelector("summary");
  function outside(event) {
    if (!details.contains(event.target)) details.open = false;
  }
  function escape(event) {
    if (event.key !== "Escape" || !details.open) return;
    event.preventDefault();
    details.open = false;
    summary?.focus({ preventScroll: true });
  }
  function remove() {
    document.removeEventListener("pointerdown", outside);
    document.removeEventListener("focusin", outside);
    document.removeEventListener("keydown", escape);
  }
  function sync() {
    if (!details.open) return remove();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
  }
  // Native toggle events are queued. Escape may arrive before the document listener is attached.
  details.addEventListener("keydown", escape);
  details.addEventListener("toggle", sync);
  sync();
  return () => {
    details.removeEventListener("keydown", escape);
    details.removeEventListener("toggle", sync);
    remove();
  };
}

// Limit style invalidation to artwork. A long list never needs a layout read on pointer movement.
export function initRoom(scene) {
  const art = scene?.querySelector(".room-art");
  if (!art) return () => {};
  const motion = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  let frame = 0;
  let x = 0, y = 0;
  function paint() {
    frame = 0;
    art.style.setProperty("--scene-x", x.toFixed(3));
    art.style.setProperty("--scene-y", y.toFixed(3));
  }
  function move(event) {
    if (event.pointerType !== "mouse") return;
    x = event.clientX / innerWidth - .5;
    y = event.clientY / innerHeight - .5;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function reset() {
    cancelAnimationFrame(frame);
    x = y = 0;
    paint();
  }
  function detach() {
    scene.removeEventListener("pointermove", move);
    scene.removeEventListener("pointerleave", reset);
    reset();
  }
  function sync() {
    if (!motion.matches) return detach();
    scene.addEventListener("pointermove", move, { passive: true });
    scene.addEventListener("pointerleave", reset);
  }
  motion.addEventListener("change", sync);
  sync();
  return () => { motion.removeEventListener("change", sync); detach(); };
}

// Shared by prerendered scenes and the React pages. No session request before opening.
export function initAccountMenu(menu) {
  const popover = menu.querySelector(".account-popover");
  const name = popover.querySelector(".popover-user-name"), note = popover.querySelector(".popover-user-email");
  const unbind = bindDisclosure(menu);
  const guest = [name.textContent, note.textContent];
  const signIn = popover.querySelector(".popover-link"), signUp = popover.querySelector(".menu-primary");
  const logout = document.createElement("button");
  logout.type = "button";
  logout.textContent = "退出登录";
  let controller, leaving = false, disposed = false;

  function render(user) {
    name.textContent = user?.name || guest[0];
    note.textContent = user?.email || guest[1];
    signIn.textContent = user ? "个人中心" : "登录";
    signIn.href = user ? "/account" : "/sign-in";
    signUp.textContent = user ? "账号设置" : "注册账号";
    signUp.href = user ? "/account/settings" : "/sign-up";
    signUp.className = user ? "popover-link" : "menu-primary";
    if (user) popover.append(logout);
    else logout.remove();
  }
  async function check() {
    controller?.abort();
    if (!menu.open || leaving) {
      popover.removeAttribute("aria-busy");
      return;
    }
    controller = new AbortController();
    const { signal } = controller;
    popover.setAttribute("aria-busy", "true");
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store", signal });
      if (!response.ok) throw new Error();
      const { user } = await response.json();
      if (!signal.aborted) render(user);
    } catch {
      if (!signal.aborted) {
        render(null);
        note.textContent = "暂时无法读取账户，重新打开菜单可重试。";
      }
    } finally {
      if (!signal.aborted) popover.removeAttribute("aria-busy");
    }
  }
  async function signOut() {
    if (leaving) return;
    leaving = logout.disabled = true;
    logout.textContent = "正在退出…";
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", signal: AbortSignal.timeout?.(30000) });
      if (!response.ok || !(await response.json()).ok) throw new Error();
      location.replace("/");
    } catch {
      if (disposed) return;
      leaving = logout.disabled = false;
      logout.textContent = "退出登录";
      note.textContent = "退出失败，请检查网络后重试。";
    }
  }
  function close() {
    controller?.abort();
    menu.open = false;
    popover.removeAttribute("aria-busy");
    render(null);
  }
  menu.addEventListener("toggle", check);
  logout.addEventListener("click", signOut);
  window.addEventListener("pagehide", close);
  if (menu.open) check();
  return () => {
    disposed = true;
    menu.removeEventListener("toggle", check);
    logout.removeEventListener("click", signOut);
    window.removeEventListener("pagehide", close);
    close();
    unbind();
  };
}
