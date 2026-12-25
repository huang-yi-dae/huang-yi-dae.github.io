import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const contentDir = path.join(root, "content", "writing");
const outputDir = path.join(root, "dist");
const projects = JSON.parse(await readFile(path.join(root, "content", "projects.json"), "utf8"));
const about = JSON.parse(await readFile(path.join(root, "content", "about.json"), "utf8"));
const posts = JSON.parse(await readFile(path.join(root, "content", "posts.json"), "utf8"));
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
  const cleaned = raw.replace(/^---[\s\S]*?---\s*/, "").trim();
  const lines = cleaned.split(/\r?\n/);
  let html = "";
  let paragraph = [];
  let listOpen = false;
  let codeOpen = false;
  let mathOpen = false;
  const tocEntries = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      html += `<p>${inline(paragraph.join(" "))}</p>`;
      paragraph = [];
    }
  };
  const closeList = () => {
    if (listOpen) { html += "</ul>"; listOpen = false; }
  };

  for (const line of lines) {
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
      html += "<!--article-toc-->";
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph(); closeList();
      const level = heading[1].length;
      const id = level >= 2 ? `section-${tocEntries.length + 1}` : "";
      if (id) tocEntries.push({ id, label: inline(heading[2]), level });
      html += id ? `<h${level} id="${id}">${inline(heading[2])}</h${level}>` : `<h${level}>${inline(heading[2])}</h${level}>`;
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      if (!listOpen) { html += "<ul>"; listOpen = true; }
      html += `<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`;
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
  const toc = `<nav class="article-toc" aria-label="文章目录"><strong>目录</strong><ul>${tocEntries.map(({ id, label, level }) => `<li class="toc-level-${level}"><a href="#${id}">${label}</a></li>`).join("")}</ul></nav>`;
  return html.replace("<!--article-toc-->", toc);
}

function frontmatter(raw) {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return {};
  return Object.fromEntries(match[1].split(/\r?\n/).flatMap((line) => {
    const item = /^([\w-]+):\s*["']?(.+?)["']?\s*$/.exec(line);
    return item ? [[item[1], item[2]]] : [];
  }));
}

function shell({ title, description, body, article = false, path: pagePath = "/" }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f7f3e8">
  <meta name="color-scheme" content="light">
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${SITE}${pagePath}">
  <meta property="og:url" content="${SITE}${pagePath}">
  <meta property="og:type" content="${article ? "article" : "website"}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <link rel="alternate" type="application/rss+xml" href="${SITE}/rss.xml">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="${article ? "../" : ""}styles.css">
</head>
<body>
  <a class="skip-link" href="#main">跳到正文</a>
  <header class="site-header"><a class="wordmark" href="${article ? "../" : "./"}">黄毅 Dae</a><nav><a href="${article ? "../#projects" : "#projects"}">Projects</a><a href="${article ? "../#writing" : "#writing"}">Writing</a><a href="${article ? "../#about" : "#about"}">About</a></nav></header>
  ${body}
  <footer class="site-footer"><a href="mailto:dae201459@gmail.com">dae201459@gmail.com</a><a href="https://github.com/huang-yi-dae">GitHub</a><a href="${SITE}/rss.xml">RSS</a><a href="https://afdian.com/a/baobaodae">数字工具包 · 爱发电</a></footer>
</body>
</html>`;
}

function projectCard(project) {
  const liveLink = project.live
    ? `<a href="${project.live}" target="_blank" rel="noreferrer">打开作品 ↗</a>`
    : `<a href="${project.repo}" target="_blank" rel="noreferrer">${project.slug === "agentsearch" ? "CLI 用法" : "README"} ↗</a>`;
  return `<article class="project-card project-${project.order}"><div class="project-order">/${project.order}</div><div><p class="eyebrow">${project.en}</p><h3>${project.name}</h3><p class="project-description">${project.description}</p><details class="detail"><summary>展开详细说明</summary><p>${project.detail}</p></details><div class="tags">${project.tags.slice(0,3).map((tag) => `<span>${tag}</span>`).join("")}</div><p class="links card-links"><a href="${project.repo}" target="_blank" rel="noreferrer">源码 ↗</a>${liveLink}</p></div></article>`;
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
      ? `<section class="related-articles" id="related-articles"><p class="eyebrow">Related Articles</p><h2>相关阅读</h2><div class="related-grid">${suggested.map((item) => `<a class="related-card" href="${item.slug}.html"><span>${item.category}</span><h3>${item.title}</h3><small>${item.date}</small></a>`).join("")}</div></section>`
      : "";

    const articleBody = `<main id="main" class="article-wrap"><a class="back-link" href="../#writing">← Writing</a><article class="article"><p class="eyebrow">${article.category}${article.date ? ` · ${article.date}` : ""}</p><h1${article.lang ? ` lang="${article.lang}"` : ""}>${article.title}</h1><div class="article-content">${article.html}</div></article>${relatedHtml}</main>`;
    await writeFile(path.join(outputDir, "writing", `${article.slug}.html`), shell({ title: `${article.title} · 黄毅 Dae`, description: article.title, body: articleBody, article: true, path: `/writing/${article.slug}` }));
  }

  const sorted = [...articles].sort((a,b)=>String(b.date).localeCompare(String(a.date))).sort((a,b)=>(b.featured?1:0)-(a.featured?1:0));
  const articleCards = sorted.map((article) => `<a class="article-card${article.featured ? " is-featured" : ""}" href="writing/${article.slug}.html"><span>${article.series || article.category}</span><h3${article.lang ? ` lang="${article.lang}"` : ""}>${article.title}</h3><small>${article.date}</small></a>`).join("");
  const featuredSlugs = ["gradus","agentsradar","agentsearch","zhiheng"];
  const featured = featuredSlugs.map((slug)=>projects.find((p)=>p.slug===slug)).filter(Boolean);
  const lab = projects.filter((p)=>!featuredSlugs.includes(p.slug));
  const updated = new Date().toISOString().slice(0,10);
  const home = `<main id="main">
    <section class="intro"><div class="intro-copyblock"><p class="eyebrow">黄毅（Dae）· 中国矿业大学 大三 · Agent infra</p><h1 class="hero-title">一些还在<br>变成现实的想法。</h1><p class="lede intro-copy">我把学习、思考与行动里容易断掉的那一步，做成能亲手体验的 AI 系统。</p><p class="status"><span class="dot" aria-hidden="true"></span> 2027 春/夏实习求职中 · 上海 / 杭州 / 苏州 · 更新于 ${updated}</p><div class="cta"><a class="btn btn-primary" href="https://gradus.dpdns.org/" target="_blank" rel="noopener noreferrer">体验 Gradus ↗</a><a class="btn" href="mailto:dae201459@gmail.com">发邮件</a></div></div><div class="desk" aria-label="探索者工作台"><a class="desk-note note-build" href="#projects"><small>正在构建</small><strong>把模糊意图<br>变成下一步</strong><span>打开作品 ↓</span></a><a class="desk-note note-think" href="#writing"><small>最近在想</small><strong>掌握感<br>不是能力</strong><span>阅读文章 ↗</span></a>${projects.filter((project) => project.desk).map((project) => `<a class="desk-note note-${project.slug}" href="${project.live}" target="_blank" rel="noreferrer"><small>作品 / ${project.order}</small><strong>${project.en}</strong><span>在线体验 ↗</span></a>`).join("")}</div></section>
    <section id="projects" class="section"><p class="eyebrow">Selected work</p><h2>作品</h2><div class="projects featured-grid">${featured.map(projectCard).join("")}</div><details class="more"><summary>更多实验与工具（${lab.length}）</summary><ul class="lab-list">${lab.map((p)=>`<li><h3>${p.name}${p.slug==="qwen3raglab" ? ` <span class="tag-neg">Negative result</span>` : ""}</h3><p>${p.slug==="qwen3raglab" ? "3 个 LoRA 均未过验收；保留了归因与复现脚本。" : p.description}</p><p class="links card-links"><a href="${p.repo}">源码 ↗</a>${p.live ? `<a href="${p.live}">打开作品 ↗</a>` : `<a href="${p.repo}">${p.slug==="agentsearch" ? "CLI 用法" : "README"} ↗</a>`}</p></li>`).join("")}</ul></details></section>
    <section id="opensource" class="section opensource"><p class="eyebrow">Open source</p><h2>开源与社区</h2><p class="opensource-item"><a href="https://github.com/volcengine/OpenViking/pull/3019" target="_blank" rel="noreferrer">OpenViking #3019 · 已合并 ↗</a></p><p>修复向量数据库模块在 Windows 11 上遇到的 platform.machine() 空值和循环导入问题。</p><p>Datawhale 助教：设计 C++ LLM Engine 课程 Task02。</p></section>
    <section id="map" class="section"><p class="eyebrow">Capability map</p><h2>Agent infra 能力地图</h2><div class="table-wrap"><table class="map-table"><thead><tr><th>层</th><th>我做过什么</th><th>证据</th></tr></thead><tbody><tr><td>工具接入（MCP）</td><td>Gradus 支持 MCP 接入；agents-radar 对外提供 MCP 工具</td><td><a href="https://github.com/huang-yi-dae/Gradus">Gradus 仓库</a> · <a href="https://github.com/huang-yi-dae/agents-radar">agents-radar 仓库</a></td></tr><tr><td>检索路由</td><td>agent-search：统一检索入口 + HTTP 402 按次计费；qwen3-rag-lab：两层 RAG</td><td><a href="https://github.com/huang-yi-dae/agent-search">agent-search</a> · <a href="https://github.com/huang-yi-dae/qwen3-rag-lab">qwen3-rag-lab</a></td></tr><tr><td>运行时与沙箱</td><td>文章《为什么绑定一个文件夹不算沙箱》；SGLang 离线 Agent runtime（进行中，2027-01 黑客松）</td><td><a href="writing/why-binding-a-folder-is-not-a-sandbox.html">文章</a></td></tr><tr><td>可信与可观测</td><td>ZhiHeng：live/cache/fixture/本地降级分级；CS336 Lab：REAL/SIMULATION 分级</td><td><a href="https://github.com/huang-yi-dae/zhiyan">ZhiHeng</a> · <a href="https://github.com/huang-yi-dae/cs336-lab">CS336 Lab</a></td></tr></tbody></table></div><p>我的共同做法：不掩饰来源与失败，把 live / cache / fixture、REAL / SIMULATION 分开标注。</p></section>
    <section id="writing" class="section writing"><p class="eyebrow">Writing</p><h2>思考与笔记</h2><p class="section-copy">关于学习如何发生、行动如何延续，以及我在技术学习中留下的解释。</p><div class="article-grid">${articleCards}</div></section>
    <section id="about" class="about"><p class="eyebrow">${about.eyebrow}</p><h2>${about.heading}</h2><p class="status">2027 年春/夏我在找 Agent infra 方向的实习，上海、杭州、苏州。</p><p>${about.intro}</p>${about.principles.map((line) => `<p>${line}</p>`).join("")}<h3 class="about-subheading">Now · ${about.nowHeading}（更新于 ${updated}）</h3><ul class="about-list">${about.now.map((item) => `<li><strong>${item.title}</strong><span>${item.detail}</span>${item.linkUrl ? `<a href="${item.linkUrl}" target="_blank" rel="noreferrer">${item.linkLabel}</a>` : ""}</li>`).join("")}</ul><h3 class="about-subheading">${about.stackHeading}</h3><div class="about-stack">${about.stack.map((item) => `<span>${item}</span>`).join("")}</div><div class="about-contact-row"><span class="contact-label">联系我 / Contact:</span><a class="contact-link" href="mailto:${about.contactEmail}">${about.contactEmail} ↗</a><span class="contact-sep">/</span><a class="contact-link" href="${about.githubUrl}" target="_blank" rel="noreferrer">GitHub ↗</a></div></section>
  </main>`;
  await writeFile(path.join(outputDir, "index.html"), shell({ title: "黄毅（Dae）· Agent infra 开发者", description: "中国矿业大学大三，方向 Agent infra。作品：Gradus、agents-radar、agent-search。正在学习 SGLang，寻找 2027 春/夏实习。", body: home, path: "/" }));
  await cp(path.join(root, "styles.css"), path.join(outputDir, "styles.css"));
  await cp(path.join(root, "vercel-app", "public", "article-assets"), path.join(outputDir, "article-assets"), { recursive: true });
  await writeFile(path.join(outputDir, "404.html"), shell({ title: "页面不存在 · 黄毅 Dae", description: "页面不存在", body: `<main id="main" class="article-wrap"><h1>这一页还不存在</h1><p><a href="/">回到首页</a> · <a href="${SITE}">前往主站</a></p></main>`, path: "/" }));
  await writeFile(path.join(outputDir, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  await writeFile(path.join(outputDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}</loc></url>${posts.map((p)=>`<url><loc>${SITE}/writing/${p.slug}</loc><lastmod>${p.date}</lastmod></url>`).join("")}</urlset>`);
  const esc = (v) => String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;");
  await writeFile(path.join(outputDir, "rss.xml"), `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>黄毅 · Dae</title><link>${SITE}</link><description>学习与行动、Agent infra 技术笔记</description>${posts.map((p)=>`<item><title>${esc(p.title)}</title><link>${SITE}/writing/${p.slug}</link><guid>${SITE}/writing/${p.slug}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate></item>`).join("")}</channel></rss>`);
}

build().catch((error) => { console.error(error); process.exitCode = 1; });
