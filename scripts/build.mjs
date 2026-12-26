import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { initArticleToc } from "../vercel-app/lib/article-toc.mjs";
import { renderScene } from "../vercel-app/lib/scene-pages.mjs";
import { initRoom } from "../vercel-app/lib/room-effects.mjs";
import { bindDisclosure } from "../vercel-app/lib/disclosure.mjs";

const root = process.cwd();
const contentDir = path.join(root, "content", "writing");
const outputDir = path.join(root, "dist");
const projects = JSON.parse(await readFile(path.join(root, "content", "projects.json"), "utf8"));
const about = JSON.parse(await readFile(path.join(root, "content", "about.json"), "utf8"));
const posts = JSON.parse(await readFile(path.join(root, "content", "posts.json"), "utf8"));
const renderedMath = JSON.parse(await readFile(path.join(root, "content", "math-rendered.json"), "utf8"));
const SITE = "https://baobaodae.dpdns.org";
const fmtDate = (iso) => String(iso).slice(0,7).replace("-",".");

const articleMeta = Object.fromEntries(posts.map((p)=>[p.slug,{title:p.title,category:p.tag,date:fmtDate(p.date),lang:p.lang,featured:p.featured,series:p.series}]));

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\[([^\]]+)\]\(\/writing\/([a-z0-9-]+)\)/g, '<a href="$2.html">$1</a>');
}

function markdownToHtml(raw) {
  const cleaned = raw.replace(/^---[\s\S]*?---\s*/, "").trim().replace(/^---\s*\n/, "").trim();
  const lines = cleaned.split(/\r?\n/);
  let html = "";
  let paragraph = [];
  let listOpen = false;
  let codeOpen = false;
  let mathOpen = false;
  const tocEntries = [];
  let firstHeading = true;
  let chapterMode = false;

  const flushParagraph = () => {
    if (paragraph.length) {
      html += `<p>${inline(paragraph.join(" "))}</p>`;
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listOpen) { html += `</${listOpen}>`; listOpen = false; }
  };

  const tableCells = (line) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim());
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    if (!codeOpen && !mathOpen && line.trim() === "```latex") {
      flushParagraph(); closeList();
      const source = [];
      while (lineIndex + 1 < lines.length && lines[lineIndex + 1].trim() !== "```") source.push(lines[++lineIndex]);
      if (lineIndex + 1 < lines.length) lineIndex++;
      const latex = source.join("\n");
      const expressions = latex.split(/\n\s*\n/).filter((block) => block.trim());
      html += '<div class="article-math">' + expressions.map((expression) => (Object.hasOwn(renderedMath, expression.trim()) ? renderedMath[expression.trim()] : `<pre class="math"><code>${escapeHtml(expression)}</code></pre>`)).join("") + '</div>';
      continue;
    }
    if (!codeOpen && !mathOpen && /^\|.*\|$/.test(line.trim()) && /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test((lines[lineIndex + 1] || "").trim())) {
      const headers = tableCells(line);
      const separator = tableCells(lines[lineIndex + 1]);
      if (headers.length === separator.length) {
        flushParagraph(); closeList();
        lineIndex++;
        const rows = [];
        while (lineIndex + 1 < lines.length && /^\|.*\|$/.test(lines[lineIndex + 1].trim())) {
          const cells = tableCells(lines[lineIndex + 1]);
          if (cells.length !== headers.length) break;
          rows.push(cells); lineIndex++;
        }
        html += '<div class="article-table"><table><thead><tr>' + headers.map((cell) => `<th scope="col">${inline(cell)}</th>`).join("") + '</tr></thead><tbody>' +
          rows.map((row) => '<tr>' + row.map((cell) => `<td>${inline(cell)}</td>`).join("") + '</tr>').join("") + '</tbody></table></div>';
        continue;
      }
    }
    if (line.startsWith("```")) {
      flushParagraph(); closeList();
      html += codeOpen ? "</code></pre>" : "<pre><code>";
      codeOpen = !codeOpen;
      continue;
    }
    if (codeOpen) { html += `${escapeHtml(line)}\n`; continue; }
    if (line.trim() === "$$") {
      flushParagraph(); closeList();
      html += mathOpen ? "</code></pre>" : '<pre class="math"><code>';
      mathOpen = !mathOpen;
      continue;
    }
    if (mathOpen) { html += `${escapeHtml(line)}\n`; continue; }
    // Article figures use a local, restricted asset path; captions are escaped.
    const figure = /^!\[([^\]]+)\]\((\/article-assets\/[a-zA-Z0-9_/-]+\.png)\)$/.exec(line.trim());
    if (figure) {
      flushParagraph(); closeList();
      const caption = escapeHtml(figure[1]);
      const alt = caption.replaceAll('"', "&quot;");
      const src = ".." + figure[2];
      html += `<figure class="article-figure"><a href="${src}" target="_blank" rel="noopener noreferrer"><img src="${src}" alt="${alt}" loading="lazy" decoding="async"></a><figcaption>${caption}</figcaption></figure>`;
      continue;
    }
    if (line.trim() === "[TOC]") {
      flushParagraph(); closeList();
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph(); closeList();
      const rawLevel = heading[1].length;
      const isTitle = firstHeading && rawLevel === 1;
      firstHeading = false;
      if (isTitle) continue;
      if (rawLevel === 1) chapterMode = true;
      const level = chapterMode ? Math.min(6, rawLevel + 1) : Math.max(2, rawLevel);
      const id = `section-${tocEntries.length + 1}`;
      const label = inline(heading[2]).replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, "$1");
      tocEntries.push({ id, label, level });
      html += `<h${level} id="${id}">${inline(heading[2])}</h${level}>`;
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      if (listOpen !== "ul") { closeList(); html += "<ul>"; listOpen = "ul"; }
      html += `<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`;
      continue;
    }
    const ordered = /^(\d+)\.\s+(.+)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (listOpen !== "ol") { closeList(); html += "<ol>"; listOpen = "ol"; }
      html += `<li>${inline(ordered[2])}</li>`;
      continue;
    }
    if (line.startsWith("> ")) {
      flushParagraph(); closeList();
      html += `<blockquote>${inline(line.slice(2))}</blockquote>`;
      continue;
    }
    if (!line.trim()) { flushParagraph(); closeList(); continue; }
    paragraph.push(line.trim());
  }
  flushParagraph(); closeList();
  if (tocEntries.length === 0) {
    tocEntries.push({ id: "article-start", label: "正文", level: 2 });
    html = '<div id="article-start"></div>' + html;
  }
  const links = `<ul>${tocEntries.map(({ id, label, level }) => `<li class="toc-level-${level}"><a href="#${id}">${label}</a></li>`).join("")}</ul>`;
  const toc = `<aside class="article-toc" aria-label="文章目录"><nav class="toc-desktop" aria-label="文章目录"><strong class="toc-title">目录</strong>${links}</nav><details class="toc-compact"><summary><span>目录</span><span aria-hidden="true">☰</span></summary><nav aria-label="文章目录">${links}</nav></details></aside>`;
  return toc + html;
}

function frontmatter(raw) {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return {};
  return Object.fromEntries(match[1].split(/\r?\n/).flatMap((line) => {
    const item = /^([\w-]+):\s*["']?(.+?)["']?\s*$/.exec(line);
    return item ? [[item[1], item[2]]] : [];
  }));
}

function shell({ title, description, body, article = false, scene = false, path: pagePath = "/" }) {
  const base = pagePath === "/" ? "/" : "../";
  const home = scene && pagePath === "/";
  const css = home ? "night" : scene ? "scenes" : "reading";
  const active = (name) => pagePath.startsWith("/"+name) ? ' aria-current="page"' : "";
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
  <script> (${bindDisclosure.toString()})(document.querySelector(".account-menu"));</script>
  ${article ? '<script>(' + initArticleToc.toString() + ')();</script>'
    : home ? '<script type="module">import { initSceneEffects } from "/scene-effects.mjs"; initSceneEffects(document.querySelector(".night-home"));</script>'
    : scene ? '<script>(' + initRoom.toString() + ')(document.querySelector(".room-scene"));</script>' : ""}
</body>
</html>`;
}

async function build() {
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(path.join(outputDir, "writing"), { recursive: true });
  const files = (await readdir(contentDir)).filter((file) => file.endsWith(".md") && !file.startsWith("_")).sort();
  const articles = [];

  for (const file of files) {
    const slug = file.replace(/\.md$/, "");
    const source = await readFile(path.join(contentDir, file), "utf8");
    const fm = frontmatter(source); const meta = { title: slug.replaceAll("-", " "), category: "Writing", date: "", ...articleMeta[slug] }; if (fm.date && !articleMeta[slug]) meta.date = fmtDate(fm.date);
    const html = markdownToHtml(source);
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
      ? `<section class="related-articles" id="related-articles"><p class="eyebrow">Related Articles</p><h2>相关阅读</h2><div class="related-grid">${suggested.map((item) => `<a class="related-card" href="${item.slug}.html"><span data-category="${escapeHtml(item.category)}">${item.category}</span><h3>${item.title}</h3><small>${item.date}</small></a>`).join("")}</div></section>`
      : "";

    const articleBody = `<main id="main" class="article-wrap"><a class="back-link" href="./">← Writing</a><article class="article"><p class="eyebrow">${article.category}${article.date ? ` · ${article.date}` : ""}</p><h1${article.lang ? ` lang="${article.lang}"` : ""}>${article.title}</h1><div class="article-content" lang="${article.lang || "zh-CN"}">${article.html}</div></article>${relatedHtml}</main>`;
    await writeFile(path.join(outputDir, "writing", `${article.slug}.html`), shell({ title: `${article.title} · 黄毅 Dae`, description: article.title, body: articleBody, article: true, path: `/writing/${article.slug}` }));
  }

  const updated = new Date().toISOString().slice(0,10);
  const meta = {home:["黄毅（Dae）· Agent infra 开发者","中国矿业大学大三，Agent infra 开发者。","/"],projects:["作品 · 黄毅 Dae","Dae 的作品与实验。","/projects"],writing:["思考与笔记 · 黄毅 Dae","关于学习、思考与行动的笔记。","/writing"],now:["正在做的事 · 黄毅 Dae","近期学习与项目。","/now"]};
  for (const kind of Object.keys(meta)) {
    const [title,description,url]=meta[kind], base=kind==="home"?"./":"../";
    const links={projects:base+"projects/",writing:base+"writing/",now:base+"now/",article:(slug)=>base+"writing/"+slug+".html"};
    const body='<main id="main" class="scene-main">'+renderScene(kind,{projects,posts,about,updated,links})+'</main>';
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
  await writeFile(path.join(outputDir, "404.html"), shell({ title: "页面不存在 · 黄毅 Dae", description: "页面不存在", body: `<main id="main" class="article-wrap"><h1>这一页还不存在</h1><p><a href="/">回到首页</a> · <a href="${SITE}">前往主站</a></p></main>`, path: "/" }));
  await writeFile(path.join(outputDir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  await writeFile(path.join(outputDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}</loc></url>${["projects","writing","now"].map(name=>`<url><loc>${SITE}/${name}</loc></url>`).join("")}${posts.map((p)=>`<url><loc>${SITE}/writing/${p.slug}</loc><lastmod>${p.date}</lastmod></url>`).join("")}</urlset>`);
  const esc = (v) => String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  await writeFile(path.join(outputDir, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>黄毅 · Dae</title><link>${SITE}</link><description>学习与行动、Agent infra 技术笔记</description>${posts.map((p)=>`<item><title>${esc(p.title)}</title><link>${SITE}/writing/${p.slug}</link><guid>${SITE}/writing/${p.slug}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate></item>`).join("")}</channel></rss>`);
}

build().catch((error) => { console.error(error); process.exitCode = 1; });
