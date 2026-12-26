"use client";

import { useEffect } from "react";
import { initArticleToc } from "@/lib/article-toc.mjs";

export default function ArticleTocControls({ slug }: { slug: string }) {
  useEffect(() => initArticleToc(), [slug]);
  return null;
}
