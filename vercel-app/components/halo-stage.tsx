"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSilkSurface } from "@/components/flowing-silk";
import type { HaloNode, HaloSeal } from "@/lib/halo";

function orbitAngle(nodes: HaloNode[], node: HaloNode): number {
  const peers = nodes.filter((item) => item.orbit === node.orbit);
  const index = peers.findIndex((item) => item.id === node.id);
  const shift = node.orbit === "outer" ? Math.PI / peers.length : 0;
  return -Math.PI / 2 + shift + (index / peers.length) * Math.PI * 2;
}

function focusableIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), textarea, input, select")].filter(
    (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true"
  );
}

function HaloPanel({ node, onClose }: { node: HaloNode; onClose: () => void }) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const root = panelRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !root) return;
      const items = focusableIn(root);
      if (items.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const leavingForward = !event.shiftKey && (active === last || !root.contains(active));
      const leavingBackward = event.shiftKey && (active === first || active === root || !root.contains(active));
      if (leavingForward) {
        event.preventDefault();
        first.focus();
      } else if (leavingBackward) {
        event.preventDefault();
        last.focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!root || root.contains(event.target as Node)) return;
      const items = focusableIn(root);
      (items[0] ?? root).focus();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocusIn);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
      document.body.style.overflow = previous;
      opener?.focus();
    };
  }, []);

  const panel = (
    <div className="halo-panel-backdrop" onClick={onClose}>
      <div
        ref={panelRef}
        id="halo-panel"
        className="halo-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <p className="halo-kicker">{node.kicker}</p>
        <h2 id={titleId}>{node.title}</h2>
        {node.placeholder ? (
          <div className="photo-placeholder">
            <span>占位</span>
            <small>还没有照片</small>
          </div>
        ) : null}
        {node.image && !node.placeholder ? <img className="halo-photo" src={node.image} alt={node.title} /> : null}
        {node.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        {node.points && node.points.length > 0 ? (
          <>
            {node.listHeading ? <h3>{node.listHeading}</h3> : null}
            <ul className="halo-points">
              {node.points.map((point) => (
                <li key={point.title}>
                  <strong>{point.title}</strong>
                  <span>{point.detail}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {node.tags && node.tags.length > 0 ? (
          <>
            {node.tagHeading ? <h3>{node.tagHeading}</h3> : null}
            <p className="halo-tags">{node.tags.join(" · ")}</p>
          </>
        ) : null}
        {node.links.length > 0 ? (
          <div className="halo-links">
            {node.links.map((link) =>
              link.external || link.href.startsWith("mailto:") ? (
                <a key={link.href} href={link.href} target={link.external ? "_blank" : undefined} rel={link.external ? "noreferrer" : undefined}>
                  {link.label}
                </a>
              ) : (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              )
            )}
          </div>
        ) : null}
        <button type="button" className="halo-close" onClick={onClose}>
          关闭
        </button>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(panel, document.body);
}

function uvFromOrbit(angle: number, orbit: "inner" | "outer", stageWidth: number) {
  // Keep rings outside the seal; outer must always stay beyond inner.
  const inner = Math.min(0.34, Math.max(0.2, 170 / Math.max(stageWidth, 1)));
  const outer = Math.min(0.47, inner + 0.12);
  const radius = orbit === "inner" ? inner : outer;
  const u = 0.5 + Math.cos(angle) * radius;
  const v = Math.min(0.66, Math.max(0.26, 0.43 + Math.sin(angle) * radius * 0.58));
  return { u, v };
}

export default function HaloStage({ seal, nodes }: { seal: HaloSeal; nodes: HaloNode[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = nodes.find((node) => node.id === openId) ?? null;
  const intro = nodes.find((node) => node.kind === "intro");
  const surface = useSilkSurface();
  const stageRef = useRef<HTMLElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>());
  const sealRef = useRef<HTMLButtonElement>(null);
  const footRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!surface) return;
    const place = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const bounds = stage.getBoundingClientRect();
      if (bounds.width < 2 || bounds.height < 2) return;

      nodes.forEach((node) => {
        const el = nodeRefs.current.get(node.id);
        if (!el) return;
        const angle = orbitAngle(nodes, node);
        const uv = uvFromOrbit(angle, node.orbit, bounds.width);
        const s = surface.sample(uv.u, uv.v);
        const openBoost = openId === node.id ? 1.1 : 1;
        el.style.transform = `translate3d(${s.x}px, ${s.y}px, ${s.z}px) translate(-50%, -50%) rotateX(${s.rotateX}deg) rotateY(${s.rotateY}deg) scale(${(0.78 + s.scale * 0.34) * openBoost})`;
        el.style.opacity = String(0.78 + s.shade * 0.22);
        el.style.zIndex = String(30 + Math.round(s.z + 20));
        el.style.filter = `brightness(${0.88 + s.shade * 0.22})`;
        el.classList.add("is-placed");
      });

      if (sealRef.current) {
        const s = surface.sample(0.5, 0.45);
        sealRef.current.style.transform = `translate3d(${s.x}px, ${s.y}px, ${s.z + 8}px) translate(-50%, -50%) rotateX(${s.rotateX * 0.65}deg) rotateY(${s.rotateY * 0.65}deg) scale(${0.88 + s.scale * 0.28})`;
        sealRef.current.style.zIndex = "240";
        sealRef.current.classList.add("is-placed");
      }

      if (footRef.current) {
        const s = surface.sample(0.5, 0.9);
        footRef.current.style.transform = `translate3d(${s.x}px, ${s.y}px, 0) translate(-50%, -50%)`;
        footRef.current.style.zIndex = "230";
        footRef.current.classList.add("is-placed");
        footRef.current.style.opacity = "1";
      }
    };

    place();
    return surface.subscribe(place);
  }, [surface, nodes, openId]);

  return (
    <section ref={stageRef} className="halo-stage halo-stage-curved" aria-labelledby="halo-title">
      <h1 id="halo-title" className="sr-only">
        {seal.caption}，{seal.line}
      </h1>
      {nodes.map((node, index) => (
        <button
          key={node.id}
          ref={(el) => {
            if (el) nodeRefs.current.set(node.id, el);
            else nodeRefs.current.delete(node.id);
          }}
          type="button"
          className={`talisman talisman-on-silk${node.placeholder ? " is-placeholder" : ""}${openId === node.id ? " is-open" : ""}`}
          style={{ animationDelay: `${index * 0.37}s` }}
          aria-label={`${node.label}，${node.title}`}
          aria-expanded={openId === node.id}
          aria-controls={openId === node.id ? "halo-panel" : undefined}
          data-halo-node={node.id}
          onClick={() => setOpenId(node.id)}
        >
          <span className="talisman-glyph" aria-hidden="true">
            {node.glyph}
          </span>
          <span className="talisman-label">{node.label}</span>
          {node.placeholder ? <span className="talisman-ph">占位</span> : null}
        </button>
      ))}
      <button
        ref={sealRef}
        type="button"
        className="seal seal-on-silk"
        onClick={() => intro && setOpenId(intro.id)}
        aria-label={`${seal.caption} ${seal.latin}`}
      >
        <span className="seal-char">{seal.character}</span>
        <span className="seal-name">
          {seal.caption} · {seal.latin}
        </span>
      </button>
      <div ref={footRef} className="halo-foot halo-foot-live">
        <p>{seal.line}</p>
        <span className="halo-hint">绢随手动 · 点击展开</span>
      </div>
      {open ? <HaloPanel node={open} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
}
