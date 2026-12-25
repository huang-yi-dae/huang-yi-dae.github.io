"use client";

import { useEffect } from "react";

export default function ArticleTocControls() {
  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest(".toc-compact a[href^='#']");
      const menu = link?.closest("details");
      if (menu) menu.open = false;
    };
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, []);
  return null;
}
