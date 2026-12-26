import { describe, expect, it } from "vitest";
import { getAllArticles, getArticle, markdownToHtml } from "../lib/articles";

describe("technical article publishing", () => {
  it("includes both imported articles and preserves the existing sandbox article", () => {
    const slugs = getAllArticles().map((article) => article.slug);
    for (const slug of [
      "why-binding-a-folder-is-not-a-sandbox",
      "why-a-separate-agent-process-is-not-enough",
      "step-5-preview-indexer",
    ]) {
      expect(slugs.filter((value) => value === slug)).toHaveLength(1);
      expect(getArticle(slug)?.contentHtml.length).toBeGreaterThan(1000);
    }
    const sandbox = getArticle("why-a-separate-agent-process-is-not-enough");
    expect(sandbox?.contentHtml).toContain('href="/writing/why-binding-a-folder-is-not-a-sandbox"');
    expect(sandbox?.contentHtml).not.toContain("app.notion.com");
  });

  it("renders all ten figures and navigable section links", () => {
    const html = getArticle("step-5-preview-indexer")!.contentHtml;
    expect(html.match(/<figure class="article-figure">/g)).toHaveLength(10);
    expect(html.match(/<figcaption>/g)).toHaveLength(10);
    const ids = [...html.matchAll(/href="#(section-\d+)"/g)].map((match) => match[1]);
    expect(ids.length).toBeGreaterThan(4);
    for (const id of ids) expect(html).toContain(`id="${id}"`);
    expect(html).not.toContain("notion-file-block:");
  });

  it("renders Agent fundamentals with original tables, equations and all heading levels", () => {
    const html = getArticle("agent-fundamentals")!.contentHtml;
    expect(html.match(/<table>/g)).toHaveLength(3);
    expect(html.match(/<math[ >]/g)).toHaveLength(8);
    expect(html.match(/<h4 id=/g)).toHaveLength(12);
    expect(html).not.toContain("katex-error");
    expect(html).toContain("5. 总结");
    expect(html).toContain("MiniMax Code: Harness Engineering for Agent Efficiency");
    expect(html).not.toContain("notion-file-block:");
  });

  it("builds a floating desktop directory and compact directory for every article", () => {
    for (const { slug } of getAllArticles()) {
      const html = getArticle(slug)!.contentHtml;
      expect(html).not.toContain("[TOC]");
      const desktop = html.match(/<nav class="toc-desktop"[\s\S]*?<\/nav>/)?.[0];
      const compact = html.match(/<details class="toc-compact"[\s\S]*?<\/details>/)?.[0];
      expect(desktop).toBeTruthy();
      expect(compact).toBeTruthy();
      const links = (source: string) => [...source.matchAll(/href="#([^"]+)"/g)].map((entry) => entry[1]);
      const ids = links(desktop!);
      expect(ids.length).toBeGreaterThan(0);
      expect(links(compact!)).toEqual(ids);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(html).toContain(`id="${id}"`);
    }
    expect(getArticle("why-binding-a-folder-is-not-a-sandbox")?.contentHtml).toContain("挂载表与路径映射");
    expect(getArticle("lagrange-duality")?.contentHtml).toContain("Geometry of Constrained Optimization");
  });

  it("escapes captions and leaves untrusted image URLs and code fences inert", () => {
    const html = markdownToHtml('![A "<test>"](/article-assets/step-5-preview-indexer/a.png)');
    expect(html).toContain('alt="A &quot;&lt;test&gt;&quot;"');
    expect(html).not.toContain("<test>");
    expect(markdownToHtml('![x](javascript:alert(1))')).not.toContain("<img");
    expect(markdownToHtml('```md\n![x](/article-assets/x.png)\n```')).not.toContain("<img");
  });
});

describe("shared reading layout", () => {
  it("matches source dimensions for lazy figures", () => {
    const html = getArticle("step-5-preview-indexer")!.contentHtml;
    expect(html.match(/<img [^>]+width="\d+" height="\d+" loading="lazy"/g)).toHaveLength(10);
    expect(html).toContain('width="1620" height="990"');
  });
  it("renders English display and inline equations while retaining the source TeX", () => {
    const html = getArticle("lagrange-duality")!.contentHtml;
    expect(html.match(/<math[ >]/g)!.length).toBeGreaterThan(65);
    expect(html).toContain("\\nabla f(w^\\*)");
    expect(html).not.toContain("$$");
    expect(html).not.toContain("katex-error");
  });
  it("ends lists before paragraphs and does not interpret inline code as formatting", () => {
    const html = markdownToHtml("- one\n- two\nparagraph `x*y*z`\n\n---");
    expect(html).toContain("</li></ul><p>paragraph <code>x*y*z</code></p><hr>");
  });
  it("rejects unknown slugs and excludes the draft template", () => {
    expect(getArticle("_template")).toBeNull();
    expect(getArticle("no-such-post")).toBeNull();
  });
});
