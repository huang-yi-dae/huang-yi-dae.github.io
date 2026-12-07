import about from "../../content/about.json";
import rawHalo from "../../content/halo.json";
import projects from "../../content/projects.json";
import { getArticle, getArticleExcerpt } from "./articles";

export type HaloKind = "intro" | "photo" | "writing" | "project" | "note";
export type HaloOrbit = "inner" | "outer";

export type HaloLink = { label: string; href: string; external?: boolean };
export type HaloPoint = { title: string; detail: string };

export type HaloNode = {
  id: string;
  kind: HaloKind;
  glyph: string;
  label: string;
  orbit: HaloOrbit;
  kicker: string;
  title: string;
  paragraphs: string[];
  points?: HaloPoint[];
  listHeading?: string;
  tags?: string[];
  tagHeading?: string;
  links: HaloLink[];
  image: string | null;
  placeholder: boolean;
};

export type HaloSeal = {
  character: string;
  caption: string;
  latin: string;
  line: string;
};

type HaloNodeInput = {
  id: string;
  kind: HaloKind;
  glyph: string;
  label: string;
  orbit?: HaloOrbit;
  slug?: string;
  title?: string;
  summary?: string;
  image?: string | null;
  placeholder?: boolean;
  href?: string;
  hrefLabel?: string;
};

type HaloFile = {
  seal: HaloSeal;
  nodes: HaloNodeInput[];
};

const haloFile = rawHalo as unknown as HaloFile;

function fail(id: string, message: string): never {
  throw new Error(`content/halo.json 节点「${id}」${message}`);
}

function projectBySlug(slug: string) {
  return projects.find((project) => project.slug === slug);
}

function resolveNode(input: HaloNodeInput): HaloNode {
  const orbit = input.orbit ?? "outer";
  const base = {
    id: input.id,
    kind: input.kind,
    glyph: input.glyph,
    label: input.label,
    orbit,
    image: input.image ?? null,
    placeholder: Boolean(input.placeholder),
    links: [] as HaloLink[]
  };

  if (input.kind === "intro") {
    return {
      ...base,
      kicker: about.eyebrow,
      title: about.heading,
      paragraphs: [about.intro, ...about.principles, about.closing],
      listHeading: about.nowHeading,
      points: about.now,
      tagHeading: about.stackHeading,
      tags: about.stack,
      links: [
        { label: about.contactEmail, href: `mailto:${about.contactEmail}` },
        { label: "GitHub", href: about.githubUrl, external: true },
        { label: about.afdianLabel, href: about.afdianUrl, external: true }
      ]
    };
  }

  if (input.kind === "writing") {
    if (!input.slug) fail(input.id, "缺少 slug");
    const article = getArticle(input.slug);
    if (!article) fail(input.id, `找不到文章 ${input.slug}`);
    const excerpt = getArticleExcerpt(input.slug);
    return {
      ...base,
      kicker: [article.category, article.date].filter(Boolean).join(" · "),
      title: article.title,
      paragraphs: excerpt ? [excerpt] : [],
      links: [{ label: "阅读全文", href: `/writing/${article.slug}` }]
    };
  }

  if (input.kind === "project") {
    if (!input.slug) fail(input.id, "缺少 slug");
    const project = projectBySlug(input.slug);
    if (!project) fail(input.id, `找不到作品 ${input.slug}`);
    const paragraphs = [project.description, project.detail];
    if (!project.live) paragraphs.push("暂无在线演示");
    const links: HaloLink[] = [{ label: "源码", href: project.repo, external: true }];
    if (project.live) links.push({ label: "打开作品", href: project.live, external: true });
    return {
      ...base,
      kicker: `WORK · ${project.order} · ${project.en}`,
      title: project.name,
      paragraphs,
      tags: project.tags,
      links
    };
  }

  if (!input.title) fail(input.id, "需要 title");
  const links: HaloLink[] = [];
  if (input.href) links.push({ label: input.hrefLabel || "打开", href: input.href, external: /^https?:/.test(input.href) });
  return {
    ...base,
    kicker: input.kind === "photo" ? "PHOTO" : "NOTE",
    title: input.title,
    paragraphs: input.summary ? [input.summary] : [],
    links
  };
}

export function getHalo(): { seal: HaloSeal; nodes: HaloNode[] } {
  const ids = new Set<string>();
  const nodes = haloFile.nodes.map((node) => {
    if (!node.id || !node.glyph || !node.label) fail(node.id || "?", "需要 id、glyph 和 label");
    if (ids.has(node.id)) fail(node.id, "id 重复");
    ids.add(node.id);
    return resolveNode(node);
  });
  return { seal: haloFile.seal, nodes };
}
