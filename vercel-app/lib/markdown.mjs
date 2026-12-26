// Shared Markdown subset for the articles in content/writing. HTML in the source stays inert.
export function escapeHtml(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

const cells = line => line.trim().slice(1, -1).split("|").map(cell => cell.trim());
const separator = /^\|(?:\s*:?-{3,}:?\s*\|)+$/;

/**
 * @param {string} raw
 * @param {{
 *   staticSite?: boolean, lang?: string, math?: Record<string, string>,
 *   figures?: Record<string, {width:number, height:number}>,
 *   onFormula?: (tex:string, display:boolean, key:string) => void,
 *   onFigure?: (src:string) => void
 * }} options
 */
export function renderMarkdown(raw, options = {}) {
  const { staticSite, lang = "zh-CN", math = {}, figures = {} } = options;
  const lines = raw.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "")
    .trim().replace(/^---\s*\n/, "").split("\n");
  const headings = [], paragraph = [];
  let html = "", list = "", firstHeading = true, chapterMode = false, previous = 1;

  function formula(source, display) {
    const tex = source.trim(), key = display ? tex : "$" + tex + "$";
    options.onFormula?.(tex, display, key);
    if (Object.hasOwn(math, key)) return math[key];
    return display ? `<pre class="math"><code>${escapeHtml(tex)}</code></pre>` : `<code>${escapeHtml(key)}</code>`;
  }

  function inline(text) {
    // Consume a code span, URL or equation as one token so emphasis cannot alter its contents.
    const token = /`([^`\n]+)`|\[([^\]]+)\]\((https?:\/\/[^\s<>"')]+|\/writing\/[a-z0-9-]+)\)|\$\$([^$\n]+)\$\$|\$([^$\n]+)\$|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
    let result = "", start = 0;
    for (const match of text.matchAll(token)) {
      const [whole, code, label, url, double, single, bold, italic] = match;
      result += escapeHtml(text.slice(start, match.index));
      start = match.index + whole.length;
      if (code) {
        result += `<code>${escapeHtml(code)}</code>`;
      } else if (url) {
        const local = url.startsWith("/writing/");
        const href = local && staticSite ? url.slice("/writing/".length) + ".html" : url;
        const extra = local ? "" : ' target="_blank" rel="noopener noreferrer"';
        result += `<a href="${escapeHtml(href)}"${extra}>${escapeHtml(label)}</a>`;
      } else if (single || double) {
        result += formula(single || double, false);
      } else {
        const tag = bold ? "strong" : "em";
        result += `<${tag}>${inline(bold || italic)}</${tag}>`;
      }
    }
    return result + escapeHtml(text.slice(start));
  }
  function flush() {
    if (!paragraph.length) return;
    html += `<p>${inline(paragraph.join(" "))}</p>`;
    paragraph.length = 0;
  }
  function closeList() {
    if (list) html += `</${list}>`;
    list = "";
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], trimmed = line.trim();
    const item = /^(?:[-*]|(\d+)\.)\s+(.+)$/.exec(line);
    if (item) {
      flush();
      const tag = item[1] ? "ol" : "ul";
      if (list !== tag) {
        closeList();
        const start = item[1] && item[1] !== "1" ? ` start="${item[1]}"` : "";
        html += `<${tag}${start}>`;
        list = tag;
      }
      html += `<li>${inline(item[2])}</li>`;
      continue;
    }
    closeList();
    if (!trimmed || trimmed === "[TOC]") { flush(); continue; }

    if (trimmed.startsWith("```") || trimmed === "$$") {
      flush();
      const end = trimmed === "$$" ? "$$" : "```";
      const block = [];
      while (++i < lines.length && lines[i].trim() !== end) block.push(lines[i]);
      const source = block.join("\n");
      if (trimmed === "```latex" || end === "$$") {
        const rendered = source.split(/\n\s*\n/).filter(x => x.trim()).map(x => formula(x, true)).join("");
        html += `<div class="article-math" tabindex="0">${rendered}</div>`;
      } else html += `<pre tabindex="0"><code>${escapeHtml(source)}\n</code></pre>`;
      continue;
    }

    if (/^\|.*\|$/.test(trimmed) && separator.test((lines[i + 1] || "").trim())) {
      const header = cells(trimmed);
      if (header.length === cells(lines[i + 1]).length) {
        flush();
        i++;
        const rows = [];
        while (i + 1 < lines.length && /^\|.*\|$/.test(lines[i + 1].trim())) {
          const row = cells(lines[i + 1]);
          if (row.length !== header.length) break;
          rows.push(row);
          i++;
        }
        const th = header.map(cell => `<th scope="col">${inline(cell)}</th>`).join("");
        const body = rows.map(row => "<tr>" + row.map(cell => `<td>${inline(cell)}</td>`).join("") + "</tr>").join("");
        html += `<div class="article-table" tabindex="0"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
        continue;
      }
    }
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) { flush(); html += "<hr>"; continue; }
    const figure = /^!\[([^\]]+)\]\((\/article-assets\/[a-zA-Z0-9_/-]+\.png)\)$/.exec(trimmed);
    if (figure) {
      flush();
      const caption = escapeHtml(figure[1]), path = figure[2];
      options.onFigure?.(path);
      const src = (staticSite ? ".." : "") + path, size = figures[path];
      const box = size ? ` width="${size.width}" height="${size.height}"` : "";
      html += `<figure class="article-figure"><a href="${src}" target="_blank" rel="noopener noreferrer"><img src="${src}" alt="${caption}"${box} loading="lazy" decoding="async"></a><figcaption>${caption}</figcaption></figure>`;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      const rawLevel = heading[1].length;
      const isTitle = firstHeading && rawLevel === 1;
      firstHeading = false;
      if (isTitle) continue;
      if (rawLevel === 1) chapterMode = true;
      const level = Math.min(6, previous + 1, Math.max(2, rawLevel + Number(chapterMode)));
      previous = level;
      const id = `section-${headings.length + 1}`, title = inline(heading[2]);
      headings.push({ id, level, label: title.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/g, "$1") });
      html += `<h${level} id="${id}" tabindex="-1">${title}</h${level}>`;
      continue;
    }
    if (line.startsWith("> ")) {
      flush();
      html += `<blockquote><p>${inline(line.slice(2))}</p></blockquote>`;
      continue;
    }
    paragraph.push(trimmed);
  }
  flush();
  closeList();
  if (!headings.length) {
    headings.push({ id: "article-start", label: "正文", level: 2 });
    html = '<div id="article-start" tabindex="-1"></div>' + html;
  }
  const links = `<ul lang="${escapeHtml(lang)}">` + headings.map(({ id, label, level }) =>
    `<li class="toc-level-${level}"><a href="#${id}">${label}</a></li>`).join("") + "</ul>";
  const toc = `<aside class="article-toc" lang="zh-CN" aria-label="文章目录"><nav class="toc-desktop" aria-label="文章目录"><strong class="toc-title">目录</strong>${links}</nav><details class="toc-compact"><summary><span>目录</span><span class="toc-current" aria-hidden="true">${headings.length} 节</span><span aria-hidden="true">☰</span></summary><nav aria-label="文章目录">${links}</nav></details></aside>`;
  return toc + html;
}
