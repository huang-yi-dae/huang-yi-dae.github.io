import posts from "../../../content/posts.json";
import { SITE } from "@/lib/site";
export const dynamic = "force-static";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function GET() {
  const items = posts.map((p) => `<item><title>${esc(p.title)}</title><link>${SITE}/writing/${p.slug}</link><guid>${SITE}/writing/${p.slug}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate></item>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>黄毅 · Dae</title><link>${SITE}</link><description>学习与行动、Agent infra 技术笔记</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
