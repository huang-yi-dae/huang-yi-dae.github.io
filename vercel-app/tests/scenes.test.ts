import { sceneResponse } from "../lib/scene-response";
import { describe, expect, it } from "vitest";
import about from "../../content/about.json";
import posts from "../../content/posts.json";
import projects from "../../content/projects.json";
import { renderScene } from "../lib/scene-pages.mjs";

function render(kind: string, isStatic = false) {
  return renderScene(kind, {
    about, posts, projects, updated: "2026-12-26",
    links: {
      projects: "/projects", writing: "/writing", now: "/now",
      article: (slug: string) => isStatic ? `./${slug}.html` : `/writing/${slug}`,
    },
  });
}

describe("published rooms", () => {
  it("keeps the homepage navigable without WebGL or JavaScript", () => {
    const html = render("home");
    for (const route of ["projects", "writing", "now"]) {
      expect(html).toContain(`href="/${route}"`);
    }
    for (const title of ["作品", "写作", "近况"]) expect(html).toContain(`<strong>${title}</strong>`);
    expect(html).not.toContain("01 / BUILD");
    expect(html).not.toContain("DAE · PERSONAL SPACE");
    expect(html).not.toContain("night-contact");
    expect(html).toContain('data-legacy-about="/now"');
    expect(html).not.toContain("night-motion-toggle");
    expect(html).not.toContain("night-identity");
    expect(html).not.toContain("pet-head");
    expect(html).not.toContain("pet-feedback");
  });

  it("links every article once on both publishing targets", () => {
    const pages = render("writing", true), next = render("writing");
    for (const { slug } of posts) {
      expect(pages.split(`href="./${slug}.html"`)).toHaveLength(2);
      expect(next.split(`href="/writing/${slug}"`)).toHaveLength(2);
    }
  });

  it("retains the full project list, source links, demos and expandable details", () => {
    const html = render("projects");
    expect(html.match(/class="scene-project-row"/g)).toHaveLength(projects.length);
    for (const { name, repo, live } of projects) {
      expect(html).toContain(`<h2>${name}</h2>`);
      expect(html).toContain(`href="${repo}"`);
      expect(html).toContain(`href="${live || repo + "#readme"}"`);
    }
    expect(html.match(/<summary>详细说明/g)).toHaveLength(projects.length);
  });

  it("keeps each room separate and excludes unpublished sections", () => {
    for (const kind of ["home", "writing", "projects", "now"]) {
      const html = render(kind);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      for (const label of [about.heading, about.stackHeading, "Open Source", "能力地图"]) {
        expect(html).not.toContain(label);
      }
      if (kind !== "home") {
        expect(html).toContain('<div class="room-art"><svg');
        expect(html).not.toContain("<canvas");
      }
    }
    for (const entry of about.now) expect(render("now")).toContain(entry.title);
  });
});

describe("public Next documents", () => {
  it.each(["home", "projects", "writing", "now"] as const)("prerenders %s without a session or client framework", async kind => {
    const response = sceneResponse(kind);
    const html = await response.text();
    const path = kind === "home" ? "/" : "/" + kind;
    expect(response.headers.get("Content-Type")).toContain("text/html");
    expect(html).toContain(`rel="canonical" href="https://baobaodae.dpdns.org${path}"`);
    expect(html).toContain('href="/sign-in"');
    expect(html).toContain('href="/sign-up"');
    expect(html).toContain('href="/projects"');
    expect(html).toContain('href="/writing"');
    expect(html).toContain('href="/now"');
    expect(html).not.toContain("/_next/");
    expect(html.includes("/scene-assets/scene-effects.mjs")).toBe(kind === "home");
    expect(html.includes("/scene-assets/night.webp")).toBe(kind === "home");
    expect(html).toContain("initAccountMenu");
    expect(html).toContain('class="skip-link"');
    expect(html).toContain('class="wordmark" href="/">Dae</a>');
    const footer = html.match(/<footer[^>]*>(.*?)<\/footer>/s)![1];
    expect(footer.match(/<a /g)).toHaveLength(2);
    expect(footer).toContain(`href="mailto:${about.contactEmail}">邮箱</a>`);
    expect(html.includes('id="reduce-motion"')).toBe(kind === "home");
    expect(footer).toContain("https://github.com/huang-yi-dae");
    expect(html).toContain('name="color-scheme" content="dark"');
    expect(html).toContain('name="theme-color" content="' + (kind === "home" ? "#07122d" : "#0c1627") + '"');
    expect(html.match(/<h1>/g)).toHaveLength(1);
  });
});
