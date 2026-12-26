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
