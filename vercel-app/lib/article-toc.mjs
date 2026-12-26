// Both the static and Next.js article renderers use this controller.
export function initArticleToc() {
  const toc = document.querySelector(".article-content .article-toc");
  if (!toc) return () => {};
  const desktop = toc.querySelector(".toc-desktop");
  const compact = toc.querySelector(".toc-compact");
  const links = Array.from(toc.querySelectorAll("a[href^='#']"));
  const sections = Array.from(desktop.querySelectorAll("a[href^='#']"))
    .map((link) => document.getElementById(link.hash.slice(1)))
    .filter(Boolean);
  if (!sections.length) return () => {};

  // Keep the selected item visible without moving the article viewport.
  function reveal(link, scroller) {
    if (!link || !scroller || !scroller.clientHeight) return;
    const outer = scroller.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < outer.top + 8) scroller.scrollTop += item.top - outer.top - 8;
    else if (item.bottom > outer.bottom - 8) scroller.scrollTop += item.bottom - outer.bottom + 8;
  }

  let current = "";
  let frame = 0;
  function update(forceReveal = false) {
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const margin = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0;
    const line = Math.min(window.innerHeight - 16, padding + margin + 12);
    let active = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= line) active = section;
      else break;
    }
    // A short final section may be unable to reach the reading line.
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll > 2 && maxScroll - window.scrollY <= 2) {
      active = sections[sections.length - 1];
    }
    const hash = "#" + active.id;
    if (hash === current && !forceReveal) return;
    current = hash;
    for (const link of links) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    reveal(desktop.querySelector("[aria-current='location']"), desktop.querySelector("ul"));
    if (compact.open) {
      reveal(compact.querySelector("[aria-current='location']"), compact.querySelector("nav"));
    }
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update();
    });
  }
  function resize() { update(true); }
  function onToggle() { if (compact.open) update(true); }
  function onClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest(".toc-compact a[href^='#']");
    if (link) compact.open = false;
    schedule();
  }

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", resize);
  window.addEventListener("hashchange", schedule);
  window.addEventListener("load", schedule);
  toc.addEventListener("click", onClick);
  compact.addEventListener("toggle", onToggle);
  // Images and fonts can shift headings after the initial render.
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
  observer?.observe(toc.closest(".article-content"));
  update(true);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", resize);
    window.removeEventListener("hashchange", schedule);
    window.removeEventListener("load", schedule);
    toc.removeEventListener("click", onClick);
    compact.removeEventListener("toggle", onToggle);
  };
}
