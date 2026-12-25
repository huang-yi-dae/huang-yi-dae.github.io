import katex from "katex";
import fs from "node:fs";
import path from "node:path";
import posts from "../../content/posts.json";

export interface Article {
  slug: string;
  title: string;
  category: string;
  date: string;
  contentHtml: string;
  description?: string;
}

const articleMeta: Record<string, { title: string; category: string; date: string; lang?: string }> = Object.fromEntries(posts.map((p) => [p.slug, { title: p.title, category: p.tag, date: p.date.slice(0,7).replace("-","."), lang: "lang" in p ? p.lang : undefined }]));

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\[([^\]]+)\]\(\/writing\/([a-z0-9-]+)\)/g, '<a href="/writing/$2">$1</a>');
}

export function markdownToHtml(raw: string): string {
  // Remove frontmatter blocks
  let cleaned = raw.replace(/^---[\s\S]*?---\s*/, "").trim();
  // Remove any secondary divider block
  cleaned = cleaned.replace(/^---\s*\n/, "").trim();

  const lines = cleaned.split(/\r?\n/);
  let html = "";
  let paragraph: string[] = [];
  let listOpen: false | "ul" | "ol" = false;
  let codeOpen = false;
  let mathOpen = false;
  const tocEntries: { id: string; label: string; level: number }[] = [];
  let firstHeading = true;
  let chapterMode = false;

  const flushParagraph = () => {
    if (paragraph.length) {
      html += `<p>${inline(paragraph.join(" "))}</p>`;
      paragraph = [];
    }
  };

  const closeList = () => {
    if (listOpen) {
      html += listOpen === "ul" ? "</ul>" : "</ol>";
      listOpen = false;
    }
  };

  const tableCells = (line: string) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim());
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    if (!codeOpen && !mathOpen && line.trim() === "```latex") {
      flushParagraph(); closeList();
      const source = [];
      while (lineIndex + 1 < lines.length && lines[lineIndex + 1].trim() !== "```") source.push(lines[++lineIndex]);
      if (lineIndex + 1 < lines.length) lineIndex++;
      const latex = source.join("\n");
      const expressions = latex.split(/\n\s*\n/).filter((block) => block.trim());
      html += '<div class="article-math">' + expressions.map((expression) => katex.renderToString(expression, {
        displayMode: true, output: "mathml", trust: false, strict: "ignore", throwOnError: false,
      })).join("") + '</div>';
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
    // Code blocks
    if (line.startsWith("```")) {
      flushParagraph();
      closeList();
      html += codeOpen ? "</code></pre>" : "<pre><code>";
      codeOpen = !codeOpen;
      continue;
    }
    if (codeOpen) {
      html += `${escapeHtml(line)}\n`;
      continue;
    }

    // Math blocks $$
    if (line.trim() === "$$") {
      flushParagraph();
      closeList();
      html += mathOpen ? "</code></pre>" : '<pre class="math"><code>';
      mathOpen = !mathOpen;
      continue;
    }
    if (mathOpen) {
      html += `${escapeHtml(line)}\n`;
      continue;
    }

    // Horizontal rules
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(line.trim())) {
      flushParagraph();
      closeList();
      html += "<hr>";
      continue;
    }

    // Article figures use a local, restricted asset path; captions are escaped.
    const figure = /^!\[([^\]]+)\]\((\/article-assets\/[a-zA-Z0-9_/-]+\.png)\)$/.exec(line.trim());
    if (figure) {
      flushParagraph(); closeList();
      const caption = escapeHtml(figure[1]);
      const alt = caption.replaceAll('"', "&quot;");
      const src = figure[2];
      html += `<figure class="article-figure"><a href="${src}" target="_blank" rel="noopener noreferrer"><img src="${src}" alt="${alt}" loading="lazy" decoding="async"></a><figcaption>${caption}</figcaption></figure>`;
      continue;
    }
    if (line.trim() === "[TOC]") {
      flushParagraph(); closeList();
      continue;
    }

    // Headings
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      closeList();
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

    // Unordered lists
    if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      if (listOpen !== "ul") {
        closeList();
        html += "<ul>";
        listOpen = "ul";
      }
      html += `<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`;
      continue;
    }

    // Ordered lists
    const ordered = /^(\d+)\.\s+(.+)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (listOpen !== "ol") {
        closeList();
        html += "<ol>";
        listOpen = "ol";
      }
      html += `<li>${inline(ordered[2])}</li>`;
      continue;
    }

    // Blockquotes
    if (line.startsWith("> ")) {
      flushParagraph();
      closeList();
      html += `<blockquote><p>${inline(line.slice(2))}</p></blockquote>`;
      continue;
    }

    // Empty lines
    if (!line.trim()) {
      flushParagraph();
      closeList();
      continue;
    }

    paragraph.push(line.trim());
  }

  flushParagraph();
  closeList();
  if (tocEntries.length === 0) {
    tocEntries.push({ id: "article-start", label: "正文", level: 2 });
    html = '<div id="article-start"></div>' + html;
  }
  const links = `<ul>${tocEntries.map(({ id, label, level }) => `<li class="toc-level-${level}"><a href="#${id}">${label}</a></li>`).join("")}</ul>`;
  const toc = `<aside class="article-toc" aria-label="文章目录"><nav class="toc-desktop" aria-label="文章目录"><strong class="toc-title">目录</strong>${links}</nav><details class="toc-compact"><summary><span>目录</span><span aria-hidden="true">☰</span></summary><nav aria-label="文章目录">${links}</nav></details></aside>`;
  return toc + html;
}

function findArticlePath(slug: string): string | null {
  const candidates = [
    path.join(process.cwd(), "content", "writing", `${slug}.md`),
    path.join(process.cwd(), "..", "content", "writing", `${slug}.md`),
    path.join("/content", "writing", `${slug}.md`),
    path.resolve(process.cwd(), "content", "writing", `${slug}.md`),
    path.resolve(process.cwd(), "../content/writing", `${slug}.md`),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  return null;
}

export function getArticle(slug: string): Article | null {
  const filePath = findArticlePath(slug);
  const meta = articleMeta[slug];

  if (!filePath && !meta) {
    return null;
  }

  let rawContent = "";
  if (filePath) {
    try {
      rawContent = fs.readFileSync(filePath, "utf8");
    } catch {
      rawContent = "";
    }
  }

  const title = meta?.title || slug.replaceAll("-", " ");
  const category = meta?.category || "思考与笔记";
  const date = meta?.date || "";
  const contentHtml = rawContent ? markdownToHtml(rawContent) : `<p>${meta?.title || ""}</p>`;

  return {
    slug,
    title,
    category,
    date,
    contentHtml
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

