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

  it("escapes captions and leaves untrusted image URLs and code fences inert", () => {
    const html = markdownToHtml('![A "<test>"](/article-assets/step-5-preview-indexer/a.png)');
    expect(html).toContain('alt="A &quot;&lt;test&gt;&quot;"');
    expect(html).not.toContain("<test>");
    expect(markdownToHtml('![x](javascript:alert(1))')).not.toContain("<img");
    expect(markdownToHtml('```md\n![x](/article-assets/x.png)\n```')).not.toContain("<img");
  });
});
