import { menuContent } from "./menu.mjs";
import { escapeHtml } from "./markdown.mjs";

const SITE = "https://baobaodae.dpdns.org";

export function shell({ title, description, body, contact, scripts, primary = false, styles = "", article = false, published = "", scene = false, path: pagePath = "/" }) {
  const base = primary || pagePath === "/" ? "/" : "../";
  const end = primary ? "" : "/";
  const home = scene && pagePath === "/";
  const css = home ? "night" : scene ? "scenes" : "reading";
  const active = (name) => pagePath.startsWith("/" + name) ? ' aria-current="page"' : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="${scene ? (home ? "#07122d" : "#0c1627") : "#f7f3e8"}">
  <meta name="color-scheme" content="${scene ? "dark" : "light"}">
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${SITE}${pagePath}">
  <meta property="og:site_name" content="黄毅 · Dae">
  <meta property="og:locale" content="zh_CN">
  <meta name="twitter:card" content="summary_large_image">
  <meta property="og:url" content="${SITE}${pagePath}">
  <meta property="og:type" content="${article ? "article" : "website"}">
  ${article && published ? `<meta property="article:published_time" content="${escapeHtml(published)}">` : ""}
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <link rel="alternate" type="application/rss+xml" href="${SITE}/rss.xml">
  <title>${escapeHtml(title)}</title>
  <link rel="icon" type="image/svg+xml" href="/icon.svg">
  ${home ? '<link rel="preload" as="image" href="/scene-assets/night.webp" fetchpriority="high">' : ""}
  ${styles ? `<style>${styles}</style>` : `<link rel="stylesheet" href="${base}${css}.css${scene ? "?v=ambient-20261228" : article ? "?v=reading-20261228" : ""}">`}
</head>
<body>
  <a class="skip-link" href="#main">跳到正文</a>
  <header class="site-header"><a class="wordmark" href="${base}">黄毅 Dae</a><nav aria-label="主导航"><a href="${base}projects${end}"${active("projects")}>Projects</a><a href="${base}writing${end}"${active("writing")}>Writing</a><a href="${base}now${end}"${active("now")}>Now</a>
    <details class="account-menu" id="account-menu-details">${menuContent(primary, SITE)}</details>
  </nav></header>
  ${body}
  <footer class="site-footer"><a href="mailto:${escapeHtml(contact)}">${escapeHtml(contact)}</a><a rel="me" href="https://github.com/huang-yi-dae">GitHub</a><a href="${primary ? "" : SITE}/rss.xml">RSS</a><a href="https://afdian.com/a/baobaodae">数字工具包 · 爱发电</a></footer>
  ${scripts}
</body>
</html>`;
}
