import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { initArticleToc } from "../vercel-app/lib/article-toc.mjs";
import { renderScene } from "../vercel-app/lib/scene-pages.mjs";
import { initRoom } from "../vercel-app/lib/room-effects.mjs";
import { bindDisclosure } from "../vercel-app/lib/disclosure.mjs";

import { renderMarkdown, escapeHtml } from "../vercel-app/lib/markdown.mjs";

const root = process.cwd();
const contentDir = path.join(root, "content", "writing");
const outputDir = path.join(root, "dist");
const projects = JSON.parse(await readFile(path.join(root, "content", "projects.json"), "utf8"));
const about = JSON.parse(await readFile(path.join(root, "content", "about.json"), "utf8"));
const posts = JSON.parse(await readFile(path.join(root, "content", "posts.json"), "utf8"));
const figures = JSON.parse(await readFile(path.join(root, "content", "figure-sizes.json"), "utf8"));
const math = JSON.parse(await readFile(path.join(root, "content", "math-rendered.json"), "utf8"));
const SITE = "https://baobaodae.dpdns.org";
const fmtDate = (iso) => String(iso).slice(0,7).replace("-",".");

const articleMeta = Object.fromEntries(posts.map((p)=>[p.slug,{title:p.title,category:p.tag,date:fmtDate(p.date),lang:p.lang,featured:p.featured,series:p.series}]));

function shell({ title, description, body, article = false, scene = false, path: pagePath = "/" }) {
  const base = pagePath === "/" ? "/" : "../";
  const home = scene && pagePath === "/";
  const css = home ? "night" : scene ? "scenes" : "reading";
  const active = (name) => pagePath.startsWith("/" + name) ? ' aria-current="page"' : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="${scene && pagePath === "/" ? "#07122d" : "#f7f3e8"}">
  <meta name="color-scheme" content="${scene && pagePath === "/" ? "dark" : "light"}">
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${SITE}${pagePath}">
  <meta property="og:url" content="${SITE}${pagePath}">
  <meta property="og:type" content="${article ? "article" : "website"}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <link rel="alternate" type="application/rss+xml" href="${SITE}/rss.xml">
  <title>${escapeHtml(title)}</title>
  <link rel="icon" type="image/svg+xml" href="/icon.svg">
  ${home ? '<link rel="preload" as="image" href="/scene-assets/night.webp" fetchpriority="high">' : ""}
  <link rel="stylesheet" href="${base}${css}.css">
</head>
<body>
  <a class="skip-link" href="#main">跳到正文</a>
  <header class="site-header"><a class="wordmark" href="${base}">黄毅 Dae</a><nav aria-label="主导航"><a href="${base}projects/"${active("projects")}>Projects</a><a href="${base}writing/"${active("writing")}>Writing</a><a href="${base}now/"${active("now")}>Now</a>
    <details class="account-menu">
      <summary aria-label="账户菜单" title="账户菜单">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9" r="3"/><path d="M5.7 18.5a6.8 6.8 0 0 1 12.6 0"/>
        </svg>
      </summary>
      <div class="account-popover">
        <div class="popover-user-info"><span class="popover-user-name">账户服务</span><span class="popover-user-email">前往主站登录、注册或管理个人资料。</span></div>
        <a class="popover-link" href="${SITE}/sign-in">登录</a><a class="menu-primary" href="${SITE}/sign-up">注册账号</a>
      </div>
    </details>
  </nav></header>
  ${body}
  <footer class="site-footer"><a href="mailto:${about.contactEmail}">${about.contactEmail}</a><a href="https://github.com/huang-yi-dae">GitHub</a><a href="${SITE}/rss.xml">RSS</a><a href="https://afdian.com/a/baobaodae">数字工具包 · 爱发电</a></footer>
  <script>${bindDisclosure.toString()}; bindDisclosure(document.querySelector(".account-menu"));</script>
  ${article ? '<script>(' + initArticleToc.toString() + ')(document,bindDisclosure);</script>'
    : home ? '<script type="module">import { initSceneEffects } from "/scene-effects.mjs"; initSceneEffects(document.querySelector(".night-home"));</script>'
    : scene ? '<script>(' + initRoom.toString() + ')(document.querySelector(".room-scene"));</script>' : ""}
</body>
</html>`;
}

async function build() {
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(path.join(outputDir, "writing"), { recursive: true });
  const articles = [];
  for (const slug of Object.keys(articleMeta).sort()) {
    const source = await readFile(path.join(contentDir, `${slug}.md`), "utf8");
    if (!source.trim()) throw new Error(`Missing article text for ${slug}`);
    const meta = articleMeta[slug];
    const html = renderMarkdown(source, { staticSite: true, lang: meta.lang, math, figures });
    articles.push({ slug, ...meta, html });
  }

  for (const article of articles) {
    const related = articles
      .filter((a) => a.slug !== article.slug && a.category === article.category)
      .slice(0, 3);
    const fallback = related.length < 2
      ? articles.filter((a) => a.slug !== article.slug && a.category !== article.category).slice(0, 3 - related.length)
      : [];
    const suggested = [...related, ...fallback].slice(0, 3);

    const relatedHtml = suggested.length > 0
      ? `<section class="related-articles" id="related-articles"><p class="eyebrow">Related Articles</p><h2>相关阅读</h2><div class="related-grid">${suggested.map((item) => `<a class="related-card" href="${item.slug}.html"><span data-category="${escapeHtml(item.category)}">${item.category}</span><h3>${escapeHtml(item.title)}</h3><small>${item.date}</small></a>`).join("")}</div></section>`
      : "";

    const articleBody = `<main id="main" tabindex="-1" class="article-wrap"><div class="article-top-nav"><a class="back-link" href="./">← 返回文章列表</a><a class="favorite-link" href="${SITE}/writing/${article.slug}">前往主站收藏</a></div><article class="article"><p class="eyebrow"><span data-category="${escapeHtml(article.category)}">${escapeHtml(article.category)}</span>${article.date ? ` · ${article.date}` : ""}</p><h1${article.lang ? ` lang="${article.lang}"` : ""}>${escapeHtml(article.title)}</h1><div class="article-content" lang="${article.lang || "zh-CN"}">${article.html}</div></article>${relatedHtml}</main>`;
    await writeFile(path.join(outputDir, "writing", `${article.slug}.html`), shell({ title: `${article.title} · 黄毅 Dae`, description: article.title, body: articleBody, article: true, path: `/writing/${article.slug}` }));
  }

  const updated = new Date().toISOString().slice(0,10);
  const meta = {home:["黄毅（Dae）· Agent infra 开发者","中国矿业大学大三，Agent infra 开发者。","/"],projects:["作品 · 黄毅 Dae","Dae 的作品与实验。","/projects"],writing:["思考与笔记 · 黄毅 Dae","关于学习、思考与行动的笔记。","/writing"],now:["正在做的事 · 黄毅 Dae","近期学习与项目。","/now"]};
  for (const kind of Object.keys(meta)) {
    const [title,description,url]=meta[kind], base=kind==="home"?"./":"../";
    const links={projects:base+"projects/",writing:base+"writing/",now:base+"now/",article:(slug)=>base+"writing/"+slug+".html"};
    const body='<main id="main" tabindex="-1" class="scene-main">'+renderScene(kind,{projects,posts,about,updated,links})+'</main>';
    const out=kind==="home"?outputDir:path.join(outputDir,kind);await mkdir(out,{recursive:true});
    await writeFile(path.join(out,"index.html"),shell({title,description,body,scene:true,path:url}));
  }
  const baseCss = await readFile(path.join(root, "styles.css"), "utf8");
  for (const [name, file] of [["night", "night"], ["scenes", "scenes"], ["reading", "typography"]]) {
    const css = await readFile(path.join(root, file + ".css"), "utf8");
    await writeFile(path.join(outputDir, name + ".css"), baseCss + "\n" + css);
  }
  for (const file of ["character-motion.mjs", "scene-effects.mjs"]) {
    await cp(path.join(root, "vercel-app", "lib", file), path.join(outputDir, file));
  }
  await cp(path.join(root, "vercel-app", "app", "icon.svg"), path.join(outputDir, "icon.svg"));
  await cp(path.join(root, "vercel-app", "public", "scene-assets"), path.join(outputDir, "scene-assets"), {recursive:true});
  await cp(path.join(root, "vercel-app", "public", "article-assets"), path.join(outputDir, "article-assets"), { recursive: true });
  await writeFile(path.join(outputDir, "404.html"), shell({ title: "页面不存在 · 黄毅 Dae", description: "页面不存在", body: `<main id="main" tabindex="-1" class="article-wrap"><h1>这一页还不存在</h1><p><a href="/">回到首页</a> · <a href="${SITE}">前往主站</a></p></main>`, path: "/" }));
  await writeFile(path.join(outputDir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  await writeFile(path.join(outputDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}</loc></url>${["projects","writing","now"].map(name=>`<url><loc>${SITE}/${name}</loc></url>`).join("")}${posts.map((p)=>`<url><loc>${SITE}/writing/${p.slug}</loc><lastmod>${p.date}</lastmod></url>`).join("")}</urlset>`);
  const esc = (v) => String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  await writeFile(path.join(outputDir, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>黄毅 · Dae</title><link>${SITE}</link><description>学习与行动、Agent infra 技术笔记</description>${posts.map((p)=>`<item><title>${esc(p.title)}</title><link>${SITE}/writing/${p.slug}</link><guid>${SITE}/writing/${p.slug}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate></item>`).join("")}</channel></rss>`);
}

build().catch((error) => { console.error(error); process.exitCode = 1; });
