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

export type ListedPost = {
  slug: string;
  title: string;
  tag: string;
  date: string;
  lang?: string;
  featured?: boolean;
  series?: string;
};

function writingDirs(): string[] {
  return [
    path.join(process.cwd(), "content", "writing"),
    path.join(process.cwd(), "..", "content", "writing"),
  ];
}

function parseFrontmatter(raw: string): Record<string, string> {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return {};
  return Object.fromEntries(match[1].split(/\r?\n/).flatMap((line) => {
    const item = /^([\w-]+):\s*["']?(.+?)["']?\s*$/.exec(line);
    return item ? [[item[1], item[2]]] : [];
  }));
}

function normalizeDate(value: string | undefined): string {
  if (!value) return "";
  return value.replaceAll(".", "-");
}

function listMarkdownFiles(): { slug: string; raw: string }[] {
  for (const dir of writingDirs()) {
    if (!fs.existsSync(/* turbopackIgnore: true */ dir)) continue;
    return fs.readdirSync(/* turbopackIgnore: true */ dir)
      .filter((file) => file.endsWith(".md") && !file.startsWith("_"))
      .sort()
      .map((file) => ({ slug: file.replace(/\.md$/, ""), raw: fs.readFileSync(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ dir, file), "utf8") }));
  }
  return [];
}

function catalogPost(slug: string) {
  return posts.find((post) => post.slug === slug);
}

export function getListedPosts(): ListedPost[] {
  const listed = new Map<string, ListedPost>();
  for (const file of listMarkdownFiles()) {
    const fm = parseFrontmatter(file.raw);
    listed.set(file.slug, {
      slug: file.slug,
      title: fm.title || file.slug.replaceAll("-", " "),
      tag: fm.category || "Writing",
      date: normalizeDate(fm.date),
      lang: fm.lang || fm.language,
    });
  }
  for (const post of posts) {
    const current = listed.get(post.slug);
    listed.set(post.slug, {
      slug: post.slug,
      title: post.title,
      tag: post.tag,
      date: post.date,
      lang: "lang" in post ? post.lang : current?.lang,
      featured: "featured" in post ? Boolean(post.featured) : current?.featured,
      series: "series" in post ? String(post.series) : current?.series,
    });
  }
  return [...listed.values()].sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

function metaFor(slug: string, raw = ""): { title: string; category: string; date: string; lang?: string } {
  const listed = getListedPosts().find((post) => post.slug === slug);
  if (listed) {
    return { title: listed.title, category: listed.tag, date: listed.date ? listed.date.slice(0, 7).replace("-", ".") : "", lang: listed.lang };
  }
  const fm = parseFrontmatter(raw);
  return {
    title: fm.title || slug.replaceAll("-", " "),
    category: fm.category || "思考与笔记",
    date: fm.date ? normalizeDate(fm.date).slice(0, 7).replace("-", ".") : "",
    lang: fm.lang || fm.language,
  };
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function inline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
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
  let hasSkippedFirstH1 = false;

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

  for (const line of lines) {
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

    // Headings
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      closeList();
      const level = heading[1].length;
      // If first line is # Main Title, skip it since the page template already renders <h1>
      if (level === 1 && !hasSkippedFirstH1) {
        hasSkippedFirstH1 = true;
        continue;
      }
      html += `<h${level}>${inline(heading[2])}</h${level}>`;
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
  return html;
}

function findArticlePath(slug: string): string | null {
  const candidates = [
    path.join(process.cwd(), "content", "writing", `${slug}.md`),
    path.join(process.cwd(), "..", "content", "writing", `${slug}.md`),
  ];
  for (const c of candidates) {
    if (fs.existsSync(/* turbopackIgnore: true */ c)) {
      return c;
    }
  }
  return null;
}

export function getArticle(slug: string): Article | null {
  const filePath = findArticlePath(slug);
  const catalog = catalogPost(slug);

  if (!filePath && !catalog) {
    return null;
  }

  let rawContent = "";
  if (filePath) {
    try {
      rawContent = fs.readFileSync(/* turbopackIgnore: true */ filePath, "utf8");
    } catch {
      rawContent = "";
    }
  }

  const meta = metaFor(slug, rawContent);
  const contentHtml = rawContent ? markdownToHtml(rawContent) : `<p>${meta.title || ""}</p>`;

  return {
    slug,
    title: meta.title,
    category: meta.category,
    date: meta.date,
    contentHtml
  };
}

export function getAllArticles(): { slug: string; title: string; category: string; date: string; lang?: string; featured?: boolean; series?: string }[] {
  return getListedPosts().map((post) => ({
    slug: post.slug,
    category: post.tag,
    title: post.title,
    date: post.date ? post.date.slice(0, 7).replace("-", ".") : "",
    lang: post.lang,
    featured: post.featured,
    series: post.series,
  }));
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

