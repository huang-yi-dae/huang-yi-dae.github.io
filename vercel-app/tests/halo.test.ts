import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { inlineParts, ritualTiming, splitLead, titleCharStep } from "../lib/article-ritual";
import { getArticle } from "../lib/articles";
import { getHalo } from "../lib/halo";

describe("halo config", () => {
  const halo = getHalo();

  it("resolves real intro, writing, projects, and a marked photo placeholder", () => {
    const intro = halo.nodes.find((node) => node.id === "intro");
    const sandbox = halo.nodes.find((node) => node.id === "sandbox");
    const gradus = halo.nodes.find((node) => node.id === "gradus");
    const photos = halo.nodes.find((node) => node.id === "photos");

    expect(halo.seal.character).toBe("毅");
    expect(halo.seal.caption).toBe("黄毅");
    expect(intro?.paragraphs.join("\n")).toContain("我是 Dae（黄毅）");
    expect(sandbox?.title).toBe("为什么绑定一个文件夹不算沙箱");
    expect(sandbox?.links[0]?.href).toBe("/writing/why-binding-a-folder-is-not-a-sandbox");
    expect(sandbox?.paragraphs[0]).toContain("从今天开始");
    expect(gradus?.title).toContain("Gradus");
    expect(gradus?.links.some((link) => link.href === "https://github.com/huang-yi-dae/Gradus")).toBe(true);
    expect(photos?.placeholder).toBe(true);
    expect(photos?.image).toBeNull();
    expect(photos?.paragraphs[0]).toContain("占位");
  });

  it("keeps ids unique and only uses content already in the repo", () => {
    const ids = halo.nodes.map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(halo.nodes.filter((node) => node.kind === "writing").length).toBe(6);
    expect(halo.nodes.filter((node) => node.kind === "project").length).toBe(8);
    const raw = readFileSync(path.join(process.cwd(), "..", "content", "halo.json"), "utf8");
    expect(raw).not.toMatch(/lorem|placeholder person|某某/i);
  });
});

describe("article ritual", () => {
  it("splits the sandbox essay so the opening can rise and the rest stays real HTML", () => {
    const article = getArticle("why-binding-a-folder-is-not-a-sandbox");
    expect(article).not.toBeNull();
    const lead = splitLead(article!.contentHtml);
    expect(lead?.tag).toBe("blockquote");
    const parts = inlineParts(lead!.inner);
    const link = parts.find((part) => part.type === "link");
    expect(link && link.type === "link" ? link.href : "").toContain("https://x.com/Daekcmo/status/");
    expect(lead?.restHtml.startsWith("<blockquote>")).toBe(false);
    expect(lead?.restHtml).toContain("从今天开始");
  });

  it("finishes the character rise inside the settle window", () => {
    const title = "为什么绑定一个文件夹不算沙箱";
    const step = titleCharStep(Array.from(title).length);
    const titleEnd = ritualTiming.titleStart + (Array.from(title).length - 1) * step + ritualTiming.titleDuration;
    const leadEnd = ritualTiming.leadStart + (ritualTiming.leadBudget - 1) * ritualTiming.leadStep + ritualTiming.leadDuration;
    expect(titleEnd).toBeLessThanOrEqual(ritualTiming.settleMs);
    expect(leadEnd).toBeLessThanOrEqual(ritualTiming.settleMs);
    expect(ritualTiming.settleMs).toBeGreaterThanOrEqual(1500);
    expect(ritualTiming.settleMs).toBeLessThanOrEqual(2500);
  });
});
