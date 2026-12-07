import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const contentDir = path.join(root, "content", "writing");
const outputDir = path.join(root, "dist");
const projects = JSON.parse(await readFile(path.join(root, "content", "projects.json"), "utf8"));
const about = JSON.parse(await readFile(path.join(root, "content", "about.json"), "utf8"));

const articleMeta = {
  "behavioral-residual-heat": { title: "行为的残余热量", category: "学习与行动", date: "2026.05" },
  "purposeful-concept-expansion": { title: "没有明确目的的概念扩张", category: "学习与行动", date: "2026.05" },
  "mastery-is-not-ability": { title: "掌握感不是能力", category: "学习与行动", date: "2026.06" },
  "thinking-is-not-action": { title: "思考代替行动", category: "学习与行动", date: "2026.05" },
  "lagrange-duality": { title: "Where the Name ‘Lagrange Duality’ Comes From", category: "技术笔记", date: "2026.03", lang: "en" },
  "why-binding-a-folder-is-not-a-sandbox": { title: "为什么绑定一个文件夹不算沙箱", category: "技术笔记", date: "2026.12" }
};

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}

function markdownToHtml(raw) {
  const cleaned = raw.replace(/^---[\s\S]*?---\s*/, "").trim();
  const lines = cleaned.split(/\r?\n/);
  let html = "";
  let paragraph = [];
  let listOpen = false;
  let codeOpen = false;
  let mathOpen = false;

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
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph(); closeList();
      const level = heading[1].length;
      html += `<h${level}>${inline(heading[2])}</h${level}>`;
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
  return html;
}

function frontmatter(raw) {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return {};
  return Object.fromEntries(match[1].split(/\r?\n/).flatMap((line) => {
    const item = /^([\w-]+):\s*["']?(.+?)["']?\s*$/.exec(line);
    return item ? [[item[1], item[2]]] : [];
  }));
}

function shell({ title, description, body, article = false }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)} · huang-yi-dae</title>
  <link rel="stylesheet" href="${article ? "../" : ""}styles.css">
</head>
<body>
  <header class="site-header"><a class="wordmark" href="${article ? "../" : "./"}">huang-yi-dae</a><nav><a href="${article ? "../#projects" : "#projects"}">Projects</a><a href="${article ? "../#writing" : "#writing"}">Writing</a><a href="${article ? "../#about" : "#about"}">About</a></nav></header>
  ${body}
  <footer><span>huang-yi-dae</span><a href="https://github.com/huang-yi-dae">GitHub</a></footer>
</body>
</html>`;
}

function projectCard(project) {
  const liveLink = project.live
    ? `<a href="${project.live}" target="_blank" rel="noreferrer">打开作品 ↗</a>`
    : `<span class="link-muted">暂无在线演示</span>`;
  return `<article class="project-card project-${project.order}"><div class="project-order">/${project.order}</div><div><p class="eyebrow">${project.en}</p><h3>${project.name}</h3><p class="project-description">${project.description}</p><p>${project.detail}</p><div class="tags">${project.tags.map((tag) => `<span>${tag}</span>`).join("")}</div><p class="links"><a href="${project.repo}" target="_blank" rel="noreferrer">源码 ↗</a>${liveLink}</p></div></article>`;
}

async function build() {
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(path.join(outputDir, "writing"), { recursive: true });
  const files = (await readdir(contentDir)).filter((file) => file.endsWith(".md") && !file.startsWith("_")).sort();
  const articles = [];

  for (const file of files) {
    const slug = file.replace(/\.md$/, "");
    const source = await readFile(path.join(contentDir, file), "utf8");
    const meta = { title: slug.replaceAll("-", " "), category: "Writing", date: "", ...articleMeta[slug], ...frontmatter(source) };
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

    const articleBody = `<main class="article-wrap"><a class="back-link" href="../#writing">← Writing</a><article class="article"><p class="eyebrow">${article.category}${article.date ? ` · ${article.date}` : ""}</p><h1>${article.title}</h1><div class="article-content">${article.html}</div></article>${relatedHtml}</main>`;
    await writeFile(path.join(outputDir, "writing", `${article.slug}.html`), shell({ title: article.title, description: article.title, body: articleBody, article: true }));
  }

  const articleCards = articles.map((article) => `<a class="article-card" href="writing/${article.slug}.html"><span>${article.category}</span><h3>${article.title}</h3><small>${article.date}</small></a>`).join("");
  const home = `<main>
    <section class="intro"><div class="intro-copyblock"><p class="eyebrow">Dae / Independent developer</p><h1>一些还在<br>变成现实的想法。</h1><p class="intro-copy">我把学习、思考与行动里容易断掉的那一步，做成能亲手体验的 AI 系统。</p></div><div class="desk" aria-label="探索者工作台"><a class="desk-note note-build" href="#projects"><small>正在构建</small><strong>把模糊意图<br>变成下一步</strong><span>打开作品 ↓</span></a><a class="desk-note note-think" href="#writing"><small>最近在想</small><strong>掌握感<br>不是能力</strong><span>阅读文章 ↗</span></a>${projects.filter((project) => project.desk).map((project) => `<a class="desk-note note-${project.slug}" href="${project.live}" target="_blank" rel="noreferrer"><small>作品 / ${project.order}</small><strong>${project.en}</strong><span>在线体验 ↗</span></a>`).join("")}</div></section>
    <section id="projects" class="section"><p class="eyebrow">Selected work</p><h2>作品</h2><div class="projects">${projects.map(projectCard).join("")}</div></section>
    <section id="writing" class="section writing"><p class="eyebrow">Writing</p><h2>思考与笔记</h2><p class="section-copy">关于学习如何发生、行动如何延续，以及我在技术学习中留下的解释。</p><div class="article-grid">${articleCards}</div></section>
    <section id="about" class="about"><p class="eyebrow">${about.eyebrow}</p><h2>${about.heading}</h2><p>${about.intro}</p>${about.principles.map((line) => `<p>${line}</p>`).join("")}<h3 class="about-subheading">${about.nowHeading}</h3><ul class="about-list">${about.now.map((item) => `<li><strong>${item.title}</strong><span>${item.detail}</span></li>`).join("")}</ul><h3 class="about-subheading">${about.stackHeading}</h3><div class="about-stack">${about.stack.map((item) => `<span>${item}</span>`).join("")}</div><p>${about.closing.replace(about.afdianLabel, `<a href="${about.afdianUrl}" target="_blank" rel="noreferrer">${about.afdianLabel}</a>`)}</p><div class="about-contact-row"><span class="contact-label">联系我 / Contact:</span><a class="contact-link" href="mailto:${about.contactEmail}">${about.contactEmail} ↗</a><span class="contact-sep">/</span><a class="contact-link" href="${about.githubUrl}" target="_blank" rel="noreferrer">GitHub ↗</a></div></section>
  </main>`;
  await writeFile(path.join(outputDir, "index.html"), shell({ title: "huang-yi-dae", description: "Dae 的独立开发与 AI 产品作品集", body: home }));
  await cp(path.join(root, "styles.css"), path.join(outputDir, "styles.css"));
}

build().catch((error) => { console.error(error); process.exitCode = 1; });
