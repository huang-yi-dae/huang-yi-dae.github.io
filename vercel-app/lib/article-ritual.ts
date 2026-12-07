export const ritualTiming = {
  unrollMs: 880,
  titleStart: 420,
  titleStepMax: 52,
  titleBudget: 1100,
  titleDuration: 480,
  leadStart: 860,
  leadStep: 36,
  leadDuration: 440,
  leadBudget: 26,
  leadRestDelay: 1480,
  settleMs: 2360
};

export function titleCharStep(length: number): number {
  if (length <= 1) return 0;
  return Math.min(ritualTiming.titleStepMax, Math.floor(ritualTiming.titleBudget / (length - 1)));
}

export function splitLead(html: string): { tag: "p" | "blockquote"; inner: string; restHtml: string } | null {
  const trimmed = html.trimStart();
  const match = /^<(p|blockquote)>([\s\S]*?)<\/\1>/.exec(trimmed);
  if (!match) return null;
  return {
    tag: match[1] as "p" | "blockquote",
    inner: match[2],
    restHtml: trimmed.slice(match[0].length).trimStart()
  };
}

export type InlinePart =
  | { type: "text"; text: string }
  | { type: "link"; href: string; text: string };

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'");
}

function stripTags(value: string): string {
  return decodeEntities(value.replace(/<[^>]+>/g, ""));
}

export function inlineParts(inner: string): InlinePart[] {
  const parts: InlinePart[] = [];
  const pattern = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let last = 0;
  for (const match of inner.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ type: "text", text: stripTags(inner.slice(last, index)) });
    parts.push({ type: "link", href: match[1], text: stripTags(match[2]) });
    last = index + match[0].length;
  }
  if (last < inner.length) parts.push({ type: "text", text: stripTags(inner.slice(last)) });
  return parts.filter((part) => part.text.length > 0);
}
