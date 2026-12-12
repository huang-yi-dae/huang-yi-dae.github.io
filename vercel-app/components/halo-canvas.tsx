"use client";

import { useEffect, useRef } from "react";

type Mote = { x: number; y: number; r: number; a: number; s: number; drift: number };

function makeMote(width: number, height: number): Mote {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 1.5 + 0.35,
    a: Math.random() * 0.32 + 0.06,
    s: Math.random() * 0.28 + 0.06,
    drift: Math.random() * 0.22 - 0.11
  };
}

export default function HaloCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motes = Array.from({ length: 42 }, () => makeMote(800, 600));
    let alive = true;
    let frame = 0;

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const mobile = bounds.width < 720;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75);
      canvas.width = Math.max(1, Math.floor(bounds.width * dpr));
      canvas.height = Math.max(1, Math.floor(bounds.height * dpr));
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (time: number) => {
      const bounds = canvas.getBoundingClientRect();
      const width = bounds.width;
      const height = bounds.height;
      if (width < 2 || height < 2) return;
      const mobile = width < 720;
      const rayCount = mobile ? 36 : 80;
      const moteCount = mobile ? 14 : 42;
      const cx = width / 2;
      const cy = height / 2;
      const reach = Math.min(width, height) * (mobile ? 0.42 : 0.48);
      const pulse = reduce ? 1 : 0.86 + 0.14 * Math.sin(time * 0.0011);
      const spin = reduce ? 0 : time * 0.00008;

      context.clearRect(0, 0, width, height);

      const glow = context.createRadialGradient(cx, cy, reach * 0.02, cx, cy, reach * 1.45);
      glow.addColorStop(0, `rgba(255, 220, 150, ${0.34 * pulse})`);
      glow.addColorStop(0.22, `rgba(226, 164, 68, ${0.16 * pulse})`);
      glow.addColorStop(0.55, "rgba(120, 68, 22, 0.06)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);

      context.save();
      context.translate(cx, cy);
      context.rotate(spin);
      for (let index = 0; index < rayCount; index += 1) {
        const angle = (index / rayCount) * Math.PI * 2;
        const inner = reach * 0.16;
        const outer = reach * (0.92 + (index % 5) * 0.045);
        context.beginPath();
        context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        const bright = index % 4 === 0;
        context.strokeStyle = bright ? "rgba(255, 228, 176, 0.28)" : "rgba(212, 158, 68, 0.11)";
        context.lineWidth = bright ? 1.35 : 0.55;
        context.stroke();
      }
      context.restore();

      const rings: Array<[number, string, number]> = [
        [0.28, "rgba(255, 226, 170, 0.55)", 1.4],
        [0.46, "rgba(230, 177, 90, 0.32)", 1],
        [0.72, "rgba(230, 177, 90, 0.16)", 0.8],
        [1.02, "rgba(184, 132, 52, 0.12)", 0.6]
      ];
      for (const [scale, color, line] of rings) {
        context.beginPath();
        context.arc(cx, cy, reach * scale, 0, Math.PI * 2);
        context.strokeStyle = color;
        context.lineWidth = line;
        context.stroke();
      }

      if (!reduce) {
        for (let index = 0; index < moteCount; index += 1) {
          const mote = motes[index];
          mote.y -= mote.s;
          mote.x += mote.drift;
          if (mote.y < -8) {
            mote.y = height + 8;
            mote.x = Math.random() * width;
          }
          if (mote.x < -8) mote.x = width + 8;
          if (mote.x > width + 8) mote.x = -8;
          context.fillStyle = `rgba(255, 224, 164, ${mote.a})`;
          context.beginPath();
          context.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
          context.fill();
        }
      }
    };

    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (reduce) draw(0);
    });
    observer.observe(canvas);

    const loop = (time: number) => {
      if (!alive) return;
      draw(time);
      frame = requestAnimationFrame(loop);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && alive && !reduce) frame = requestAnimationFrame(loop);
    };

    if (reduce) draw(0);
    else {
      frame = requestAnimationFrame(loop);
      document.addEventListener("visibilitychange", onVisibility);
    }

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className="halo-canvas" aria-hidden="true" />;
}
