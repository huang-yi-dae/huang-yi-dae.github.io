"use client";

import { useEffect, useRef } from "react";
import { initArticleToc } from "@/lib/article-toc.mjs";
import { bindDisclosure } from "@/public/scene-assets/navigation.mjs";

export default function ArticleTocControls({ slug }: { slug: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.closest("main");
    if (root) return initArticleToc(root, bindDisclosure);
  }, [slug]);
  return <span ref={marker} hidden />;
}
