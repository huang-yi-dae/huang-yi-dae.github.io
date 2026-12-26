import fs from "node:fs";
import path from "node:path";
import posts from "../../content/posts.json";
import math from "../../content/math-rendered.json";
import figures from "../../content/figure-sizes.json";
import { renderMarkdown } from "./markdown.mjs";

export interface Article {
  slug: string;
  title: string;
  category: string;
  date: string;
  contentHtml: string;
  lang: string;
}

export function markdownToHtml(raw: string, lang = "zh-CN"): string {
  return renderMarkdown(raw, { math, figures, lang });
}

export function getArticle(slug: string): Article | null {
  const post = posts.find(item => item.slug === slug);
  if (!post) return null;
  const source = fs.readFileSync(path.join(process.cwd(), "..", "content", "writing", `${slug}.md`), "utf8");
  if (!source.trim()) throw new Error(`Missing article text for ${slug}`);
  const lang = post.lang || "zh-CN";
  return {
    slug, title: post.title, lang, category: post.tag,
    date: post.date.slice(0, 7).replace("-", "."),
    contentHtml: markdownToHtml(source, lang)
  };
}

export function getAllArticles(): { slug: string; title: string; category: string; date: string }[] {
  return posts.map((p) => ({ slug: p.slug, category: p.tag, title: p.title, date: p.date.slice(0,7).replace("-",".") }));
}

export function getRelatedArticles(currentSlug: string, limit = 3): { slug: string; title: string; category: string; date: string }[] {
  const all = getAllArticles();
  const current = all.find((a) => a.slug === currentSlug);
  const currentCategory = current ? current.category : "学习与行动";

  // Articles in the exact same category, excluding current
  const sameCategory = all.filter((a) => a.slug !== currentSlug && a.category === currentCategory);
  if (sameCategory.length >= 2) {
    return sameCategory.slice(0, limit);
  }

  // If fewer than 2-3 in the same category, backfill from other articles
  const otherArticles = all.filter((a) => a.slug !== currentSlug && a.category !== currentCategory);
  return [...sameCategory, ...otherArticles].slice(0, limit);
}
