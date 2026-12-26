"use client";

import { useEffect, useRef } from "react";
import { initRoom } from "@/lib/room-effects.mjs";

export default function SceneEffects({ kind, html }: { kind: string; html: string }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const scene = root.current?.querySelector(".scene-page");
    if (!scene) return;
    if (kind !== "home") return initRoom(scene);

    let disposed = false;
    let cleanup: (() => void) | undefined;
    import("@/lib/scene-effects.mjs").then(({ initSceneEffects }) => {
      if (!disposed) cleanup = initSceneEffects(scene);
    }).catch(() => {
      // The illustration and all destination links are already server-rendered.
    });
    return () => { disposed = true; cleanup?.(); };
  }, [kind, html]);
  return <main ref={root} id="scene" className="scene-main" dangerouslySetInnerHTML={{ __html: html }} />;
}
