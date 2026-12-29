import { escapeHtml } from "./markdown.mjs";

// Keep both URL schemes explicit. Only contentHtml is pre-rendered, trusted markup.
export function articleBody(article, related, { primary = false, site }) {
  const slug = encodeURIComponent(article.slug);
  const lang = escapeHtml(article.lang || "zh-CN");
  const category = escapeHtml(article.category);
  const favorite = primary
    ? `<div class="article-favorite" data-article="${slug}">
        <button type="button" disabled>收藏文章</button>
        <p role="status" class="sr-only"></p>
      </div>`
    : `<a class="favorite-link" href="${site}/writing/${slug}">前往主站收藏</a>`;
  const cards = related.map(item => {
    const id = encodeURIComponent(item.slug);
    const href = primary ? "/writing/" + id : id + ".html";
    const tag = escapeHtml(item.category);
    return `<a class="related-card" href="${href}"><span data-category="${tag}">${tag}</span>
      <h3>${escapeHtml(item.title)}</h3><small>${escapeHtml(item.date)}</small></a>`;
  }).join("");
  return `<main id="main" tabindex="-1" class="article-wrap">
    <div class="article-top-nav">
      <a class="back-link" href="${primary ? "/writing" : "./"}">← 返回文章列表</a>
      ${favorite}
    </div>
    <article class="article">
      <p class="eyebrow"><span data-category="${category}">${category}</span>${article.date ? " · " + escapeHtml(article.date) : ""}</p>
      <h1 lang="${lang}">${escapeHtml(article.title)}</h1>
      <div class="article-content" lang="${lang}">${article.contentHtml}</div>
    </article>
    ${cards ? `<section class="related-articles" id="related-articles">
      <p class="eyebrow">Related Articles</p><h2>相关阅读</h2>
      <div class="related-grid">${cards}</div>
    </section>` : ""}
  </main>`;
}
