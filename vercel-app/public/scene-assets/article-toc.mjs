// Self-contained for both Next and the dependency-free Pages build.
export function initArticleToc(root, bindDisclosure) {
  const content = root.querySelector(".article-content");
  const toc = content?.querySelector(".article-toc");
  if (!toc) return () => {};
  const desktop = toc.querySelector(".toc-desktop"), compact = toc.querySelector(".toc-compact");
  const large = [...desktop.querySelectorAll("a")], small = [...compact.querySelectorAll("a")];
  const sections = large.map(link => content.querySelector(link.hash));
  if (!sections.length || sections.some(section => !section)) return () => {};
  const unbind = bindDisclosure(compact);
  const preview = compact.querySelector(".toc-current");
  const labels = small.map(link => {
    const label = link.cloneNode(true);
    label.querySelectorAll("annotation").forEach(el => el.remove());
    return label.textContent;
  });
  const scrollAreas = [...content.querySelectorAll(":scope > pre, .article-table, .article-math")];
  const list = desktop.querySelector("ul"), panel = compact.querySelector("nav");
  let tops = [], line = 0, maxScroll = 0, active = -1;
  let frame = 0, dirty = true, disposed = false, revealOnOpen = false;

  function measure() {
    const margin = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0;
    line = Math.min(innerHeight - 16, margin + 12);
    maxScroll = document.documentElement.scrollHeight - innerHeight;
    tops = sections.map(section => section.getBoundingClientRect().top + scrollY);
    // The initial markup permits keyboard scrolling even without JavaScript.
    const overflowing = scrollAreas.map(area => area.scrollWidth > area.clientWidth + 1);
    scrollAreas.forEach((area, i) => {
      if (overflowing[i]) area.setAttribute("tabindex", "0");
      else area.removeAttribute("tabindex");
    });
  }
  function current() {
    if (maxScroll > 2 && maxScroll - scrollY <= 2) return tops.length - 1;
    const threshold = scrollY + line;
    let low = 0, high = tops.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (tops[mid] <= threshold) low = mid + 1;
      else high = mid;
    }
    return Math.max(0, low - 1);
  }
  // Keep the directory in view without ever scrolling the article on the reader's behalf.
  function reveal(link, scroller) {
    if (!link || !scroller.clientHeight) return;
    const outer = scroller.getBoundingClientRect(), item = link.getBoundingClientRect();
    if (item.top < outer.top + 8) scroller.scrollTop += item.top - outer.top - 8;
    else if (item.bottom > outer.bottom - 8) scroller.scrollTop += item.bottom - outer.bottom + 8;
  }
  function update() {
    frame = 0;
    if (dirty) measure();
    const next = current();
    if (next === active && !dirty && !revealOnOpen) return;
    if (active !== next) {
      for (const links of [large, small]) {
        links[active]?.removeAttribute("aria-current");
        links[next].setAttribute("aria-current", "location");
      }
      active = next;
      preview.textContent = labels[active];
    }
    reveal(large[active], list);
    if (compact.open) reveal(small[active], panel);
    dirty = revealOnOpen = false;
  }
  function schedule() {
    if (!disposed && !frame) frame = requestAnimationFrame(update);
  }
  function resize() { dirty = true; schedule(); }
  function toggle() {
    if (compact.open) { revealOnOpen = true; schedule(); }
  }
  function click(event) {
    if (!event.target.closest("a") || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    compact.open = false;
    schedule();
  }
  const events = new AbortController();
  const opts = { passive: true, signal: events.signal };
  window.addEventListener("scroll", schedule, opts);
  window.addEventListener("hashchange", schedule, opts);
  window.addEventListener("resize", resize, opts);
  window.addEventListener("pageshow", resize, opts);
  content.addEventListener("load", resize, { ...opts, capture: true });
  compact.addEventListener("toggle", toggle, opts);
  compact.addEventListener("click", click, opts);
  const observer = window.ResizeObserver && new ResizeObserver(resize);
  observer?.observe(content);
  observer?.observe(document.body);
  document.fonts?.ready.then(resize);
  update();
  return () => {
    disposed = true;
    events.abort();
    unbind();
    observer?.disconnect();
    cancelAnimationFrame(frame);
  };
}
