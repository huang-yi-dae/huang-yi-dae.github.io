"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from "react";
import { inlineParts, ritualTiming, splitLead, titleCharStep, type InlinePart } from "@/lib/article-ritual";

type Related = { slug: string; title: string; category: string; date: string };

function GlyphRun({
  text,
  active,
  delayFor,
  duration
}: {
  text: string;
  active: boolean;
  delayFor: (index: number) => number;
  duration: number;
}) {
  return Array.from(text).map((character, index) => (
    <span
      key={`${index}-${character}`}
      className={active ? "glyph glyph-rise" : "glyph"}
      style={active ? { animationDelay: `${delayFor(index)}ms`, animationDuration: `${duration}ms` } : undefined}
    >
      {character}
    </span>
  ));
}

function wrapPart(part: InlinePart, key: string, child: ReactNode) {
  if (part.type === "link") {
    return (
      <a key={key} href={part.href} target="_blank" rel="noreferrer">
        {child}
      </a>
    );
  }
  return <span key={key}>{child}</span>;
}

function Lead({ html, active }: { html: string; active: boolean }) {
  const lead = splitLead(html);
  if (!lead) return null;
  const parts = inlineParts(lead.inner);
  const Tag = lead.tag;
  let used = 0;
  const head: ReactNode[] = [];
  const tail: ReactNode[] = [];

  parts.forEach((part, index) => {
    const characters = Array.from(part.text);
    const room = Math.max(0, ritualTiming.leadBudget - used);
    const headText = characters.slice(0, room).join("");
    const tailText = characters.slice(room).join("");
    if (headText) {
      const start = used;
      head.push(
        wrapPart(
          part,
          `head-${index}`,
          <GlyphRun
            text={headText}
            active={active}
            duration={ritualTiming.leadDuration}
            delayFor={(offset) => ritualTiming.leadStart + (start + offset) * ritualTiming.leadStep}
          />
        )
      );
      used += Array.from(headText).length;
    }
    if (tailText) {
      tail.push(part.type === "link" ? (
        <a key={`tail-${index}`} href={part.href} target="_blank" rel="noreferrer">
          {tailText}
        </a>
      ) : (
        <span key={`tail-${index}`}>{tailText}</span>
      ));
    }
  });

  return (
    <Tag className="article-lead">
      {head}
      {tail.length > 0 ? <span className="lead-rest">{tail}</span> : null}
    </Tag>
  );
}

export default function RisingArticle({
  title,
  category,
  date,
  contentHtml,
  related
}: {
  title: string;
  category: string;
  date: string;
  contentHtml: string;
  related: Related[];
}) {
  const [mode, setMode] = useState<"play" | "done">("play");
  const [instant, setInstant] = useState(false);
  const step = titleCharStep(Array.from(title).length);
  const lead = splitLead(contentHtml);
  const restHtml = lead ? lead.restHtml : contentHtml;
  const playing = mode === "play" && !instant;

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInstant(true);
      setMode("done");
    }
  }, []);

  useEffect(() => {
    if (mode !== "play") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInstant(true);
      setMode("done");
      return;
    }
    const started = performance.now();
    const finish = (skipped: boolean) => {
      if (skipped) setInstant(true);
      setMode("done");
    };
    const timer = window.setTimeout(() => finish(false), ritualTiming.settleMs);
    const onWheel = (event: WheelEvent) => {
      if (performance.now() - started < 350) return;
      if (Math.abs(event.deltaY) < 4 && Math.abs(event.deltaX) < 4) return;
      finish(true);
    };
    const onTouch = () => {
      if (performance.now() - started < 350) return;
      finish(true);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== " ") return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("a, button, input, textarea")) return;
      finish(true);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("keydown", onKey);
    };
  }, [mode]);

  const skip = () => {
    setInstant(true);
    setMode("done");
  };

  return (
    <div
      className={`scroll-assembly${playing ? " is-playing" : " is-settled"}${instant ? " is-instant" : ""}`}
      style={{ "--unroll": `${ritualTiming.unrollMs}ms`, "--lead-rest": `${ritualTiming.leadRestDelay}ms` } as CSSProperties}
      onClick={(event) => {
        if (!playing) return;
        const target = event.target;
        if (target instanceof HTMLElement && target.closest("a, button")) return;
        skip();
      }}
    >
      <div className="scroll-aura" aria-hidden="true" />
      <div className="scroll-motes" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span key={index} className="scroll-mote" style={{ animationDelay: `${index * 0.7}s` }} />
        ))}
      </div>
      <div className="scroll-shadow" aria-hidden="true" />
      <div className="scroll-float">
        <div className="rod" aria-hidden="true">
          <span className="knob" />
          <span className="shaft"><span className="shaft-sheen" /></span>
          <span className="knob" />
        </div>
        <article className="scroll-paper">
          <span className="silk-edge silk-left" aria-hidden="true" />
          <span className="silk-edge silk-right" aria-hidden="true" />
          <span className="silk-sheen" aria-hidden="true" />
          <div className="scroll-copy">
            <p className="scroll-meta">
              <span>{category}</span>
              {date ? <span>{date}</span> : null}
            </p>
            <h1>
              <GlyphRun
                text={title}
                active={playing}
                duration={ritualTiming.titleDuration}
                delayFor={(index) => ritualTiming.titleStart + index * step}
              />
            </h1>
            {playing ? (
              <button type="button" className="skip-hint" onClick={skip}>
                跳过开卷
              </button>
            ) : null}
            {lead ? <Lead html={contentHtml} active={playing} /> : null}
            <div className="scroll-rest">
              <div className="article-content" dangerouslySetInnerHTML={{ __html: restHtml }} />
              {related.length > 0 ? (
                <section className="related-articles">
                  <p className="eyebrow">Related</p>
                  <h2>相关阅读</h2>
                  <div className="related-grid">
                    {related.map((item) => (
                      <Link key={item.slug} href={`/writing/${item.slug}`} className="related-card">
                        <span>{item.category}</span>
                        <h3>{item.title}</h3>
                        <small>{item.date}</small>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </article>
        <div className="rod" aria-hidden="true">
          <span className="knob" />
          <span className="shaft"><span className="shaft-sheen shaft-sheen-late" /></span>
          <span className="knob" />
        </div>
      </div>
    </div>
  );
}
