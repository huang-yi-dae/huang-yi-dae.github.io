import { getListedPosts } from "@/lib/articles";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function pubDate(value: string) {
  const normalized = /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString();
}

export function GET() {
  const items = getListedPosts().map((post) => `<item><title>${esc(post.title)}</title><link>${SITE}/writing/${post.slug}</link><guid>${SITE}/writing/${post.slug}</guid><pubDate>${pubDate(post.date)}</pubDate></item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>黄毅 · Dae</title><link>${SITE}</link><description>学习与行动、Agent infra 技术笔记</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
