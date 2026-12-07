"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode
} from "react";

export type SilkSample = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotateX: number;
  rotateY: number;
  shade: number;
};

type SilkSurfaceApi = {
  sample: (u: number, v: number) => SilkSample;
  subscribe: (listener: () => void) => () => void;
};

const SilkSurfaceContext = createContext<SilkSurfaceApi | null>(null);

export function useSilkSurface() {
  return useContext(SilkSurfaceContext);
}

type Particle = {
  x: number;
  y: number;
  z: number;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  pin: boolean;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function buildRest(
  cols: number,
  rows: number,
  width: number,
  height: number,
  mode: "halo" | "article" | "index"
): Particle[] {
  const particles: Particle[] = [];
  const padX = width * 0.06;
  const padY = height * (mode === "halo" ? 0.1 : 0.06);
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const sag = height * (mode === "halo" ? 0.11 : 0.055);
  const belly = width * (mode === "halo" ? 0.085 : 0.045);
  const twist = height * 0.03;

  for (let row = 0; row < rows; row += 1) {
    const v = row / (rows - 1);
    for (let col = 0; col < cols; col += 1) {
      const u = col / (cols - 1);
      const arch = Math.sin(Math.PI * u);
      const edgeLift = Math.cos(Math.PI * (u - 0.5)) * 0.35 + 0.65;
      const ox = padX + u * usableW;
      const oy = padY + v * usableH + sag * arch + twist * Math.sin(Math.PI * v) * (u - 0.5);
      const oz = belly * arch * edgeLift - belly * 0.35;
      const pin = col === 0 || col === cols - 1;
      particles.push({
        x: ox,
        y: oy,
        z: oz,
        ox,
        oy,
        oz,
        vx: 0,
        vy: 0,
        vz: 0,
        pin
      });
    }
  }
  return particles;
}

function project(p: Particle, width: number, height: number, focal: number) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const depth = focal / (focal + p.z);
  return {
    x: cx + (p.x - cx) * depth,
    y: cy + (p.y - cy) * depth,
    scale: depth,
    z: p.z
  };
}

function sampleMesh(
  particles: Particle[],
  cols: number,
  rows: number,
  u: number,
  v: number,
  width: number,
  height: number,
  focal: number
): SilkSample {
  const cu = clamp(u, 0, 1) * (cols - 1);
  const cv = clamp(v, 0, 1) * (rows - 1);
  const c0 = Math.floor(cu);
  const r0 = Math.floor(cv);
  const c1 = Math.min(cols - 1, c0 + 1);
  const r1 = Math.min(rows - 1, r0 + 1);
  const fu = cu - c0;
  const fv = cv - r0;

  const a = particles[r0 * cols + c0];
  const b = particles[r0 * cols + c1];
  const c = particles[r1 * cols + c0];
  const d = particles[r1 * cols + c1];

  const x = a.x * (1 - fu) * (1 - fv) + b.x * fu * (1 - fv) + c.x * (1 - fu) * fv + d.x * fu * fv;
  const y = a.y * (1 - fu) * (1 - fv) + b.y * fu * (1 - fv) + c.y * (1 - fu) * fv + d.y * fu * fv;
  const z = a.z * (1 - fu) * (1 - fv) + b.z * fu * (1 - fv) + c.z * (1 - fu) * fv + d.z * fu * fv;

  const right = particles[r0 * cols + Math.min(cols - 1, c0 + 1)];
  const down = particles[Math.min(rows - 1, r0 + 1) * cols + c0];
  const tx = right.x - a.x;
  const ty = right.y - a.y;
  const tz = right.z - a.z;
  const bx = down.x - a.x;
  const by = down.y - a.y;
  const bz = down.z - a.z;
  const nx = ty * bz - tz * by;
  const ny = tz * bx - tx * bz;
  const nz = tx * by - ty * bx;
  const nlen = Math.hypot(nx, ny, nz) || 1;

  const temp: Particle = { x, y, z, ox: x, oy: y, oz: z, vx: 0, vy: 0, vz: 0, pin: false };
  const proj = project(temp, width, height, focal);
  return {
    x: proj.x,
    y: proj.y,
    z,
    scale: proj.scale,
    rotateX: clamp((-ny / nlen) * 38, -28, 28),
    rotateY: clamp((nx / nlen) * 38, -28, 28),
    shade: clamp(0.55 + z / 120, 0.35, 1)
  };
}

export default function FlowingSilk({
  variant,
  children,
  nav
}: {
  variant: "halo" | "article" | "index";
  children: ReactNode;
  nav?: ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const listenersRef = useRef(new Set<() => void>());
  const mouseRef = useRef({ x: 0.5, y: 0.5, vx: 0, vy: 0, active: false });
  const sizeRef = useRef({ w: 1, h: 1, cols: 26, rows: 14, focal: 820 });
  const sampleCache = useRef<SilkSample>({ x: 0, y: 0, z: 0, scale: 1, rotateX: 0, rotateY: 0, shade: 1 });

  const sample = useCallback((u: number, v: number) => {
    const { w, h, cols, rows, focal } = sizeRef.current;
    if (!particlesRef.current.length) {
      sampleCache.current = { x: w * u, y: h * v, z: 0, scale: 1, rotateX: 0, rotateY: 0, shade: 1 };
      return sampleCache.current;
    }
    sampleCache.current = sampleMesh(particlesRef.current, cols, rows, u, v, w, h, focal);
    return sampleCache.current;
  }, []);

  const subscribe = useCallback((listener: () => void) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const api = useMemo(() => ({ sample, subscribe }), [sample, subscribe]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    let raf = 0;
    let flow = 0;
    let last = performance.now();

    const resize = () => {
      const bounds = stage.getBoundingClientRect();
      const mobile = bounds.width < 720;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.2 : 1.75);
      const cols = mobile ? 18 : 28;
      const rows = mobile ? 10 : 16;
      canvas.width = Math.max(1, Math.floor(bounds.width * dpr));
      canvas.height = Math.max(1, Math.floor(bounds.height * dpr));
      canvas.style.width = `${bounds.width}px`;
      canvas.style.height = `${bounds.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = {
        w: bounds.width,
        h: bounds.height,
        cols,
        rows,
        focal: Math.max(540, bounds.width * 0.72)
      };
      particlesRef.current = buildRest(cols, rows, bounds.width, bounds.height, variant);
    };

    const onPointer = (event: PointerEvent) => {
      const bounds = stage.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / Math.max(1, bounds.width);
      const y = (event.clientY - bounds.top) / Math.max(1, bounds.height);
      const prev = mouseRef.current;
      // First enter must not treat the jump from the default center as velocity.
      if (!prev.active) {
        mouseRef.current = { x, y, vx: 0, vy: 0, active: true };
        return;
      }
      mouseRef.current = {
        x,
        y,
        vx: clamp(x - prev.x, -0.1, 0.1),
        vy: clamp(y - prev.y, -0.1, 0.1),
        active: true
      };
    };
    const onLeave = () => {
      mouseRef.current.active = false;
      mouseRef.current.vx = 0;
      mouseRef.current.vy = 0;
    };

    const step = (dt: number) => {
      const { w, h, cols, rows } = sizeRef.current;
      const particles = particlesRef.current;
      if (!particles.length) return;
      const mouse = mouseRef.current;
      const t = performance.now() * 0.001;
      const damp = Math.pow(0.86, dt * 60);
      const stiffness = reduce ? 0.28 : 0.16;
      const flowAmp = reduce ? 0 : 1;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const u = col / (cols - 1);
        const v = row / (rows - 1);

        const wave =
          flowAmp *
          (Math.sin(flow * 1.7 + u * 6.2 + v * 2.4) * 5.5 +
            Math.sin(flow * 1.1 - u * 4.1 + t) * 3.2 +
            Math.cos(flow * 0.8 + v * 5.5) * 2.4);
        const targetX = p.ox + wave * 0.35;
        const targetY = p.oy + Math.sin(flow + u * Math.PI) * 3.2 * flowAmp;
        const targetZ = p.oz + Math.sin(flow * 1.3 + u * Math.PI * 2) * 7 * flowAmp;

        if (!p.pin) {
          p.vx += (targetX - p.x) * stiffness;
          p.vy += (targetY - p.y) * stiffness;
          p.vz += (targetZ - p.z) * stiffness;
        } else {
          p.x = targetX;
          p.y = targetY;
          p.z = targetZ;
          p.vx = 0;
          p.vy = 0;
          p.vz = 0;
          continue;
        }

        if (mouse.active) {
          const dx = u - mouse.x;
          const dy = v - mouse.y;
          const dist = Math.hypot(dx * 1.25, dy * 1.1);
          const influence = Math.exp(-dist * dist * 10);
          // mouse.vx/vy are already stage fractions — do not multiply by w/h again.
          const speed = Math.hypot(mouse.vx, mouse.vy);
          p.vx += mouse.vx * influence * 22;
          p.vy += mouse.vy * influence * 22 + influence * -5;
          p.vz += influence * (10 + speed * 55);
        }

        p.vx *= damp;
        p.vy *= damp;
        p.vz *= damp;
        p.x += p.vx;
        p.y += p.vy;
        p.z += p.vz;
        p.x += (p.ox - p.x) * 0.02;
        p.y += (p.oy - p.y) * 0.02;
        p.z += (p.oz - p.z) * 0.03;
      }

      // Structural springs keep the cloth coherent.
      const pull = (a: Particle, b: Particle, rest: number) => {
        if (a.pin && b.pin) return;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const diff = (dist - rest) / dist;
        const nx = dx * diff * 0.28;
        const ny = dy * diff * 0.28;
        const nz = dz * diff * 0.28;
        if (!a.pin) {
          a.x += nx;
          a.y += ny;
          a.z += nz;
        }
        if (!b.pin) {
          b.x -= nx;
          b.y -= ny;
          b.z -= nz;
        }
      };

      const restX = w / (cols - 1);
      const restY = h / (rows - 1);
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const i = row * cols + col;
          if (col < cols - 1) pull(particles[i], particles[i + 1], restX);
          if (row < rows - 1) pull(particles[i], particles[i + cols], restY);
        }
      }

      mouse.vx *= 0.82;
      mouse.vy *= 0.82;
    };

    const draw = () => {
      const { w, h, cols, rows, focal } = sizeRef.current;
      const particles = particlesRef.current;
      ctx.clearRect(0, 0, w, h);

      // Soft divine wash behind silk.
      const wash = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.42, Math.max(w, h) * 0.62);
      wash.addColorStop(0, "rgba(255, 214, 140, 0.16)");
      wash.addColorStop(0.45, "rgba(120, 70, 24, 0.08)");
      wash.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);

      const projected = particles.map((p) => project(p, w, h, focal));

      // Soft silk body — no hard facet strokes.
      ctx.save();
      ctx.beginPath();
      for (let col = 0; col < cols; col += 1) {
        const p = projected[col];
        if (col === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      for (let col = cols - 1; col >= 0; col -= 1) {
        const p = projected[(rows - 1) * cols + col];
        ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      const silkFill = ctx.createLinearGradient(0, h * 0.15, 0, h * 0.9);
      silkFill.addColorStop(0, "rgba(248, 228, 186, 0.94)");
      silkFill.addColorStop(0.45, "rgba(236, 204, 148, 0.92)");
      silkFill.addColorStop(1, "rgba(196, 148, 88, 0.9)");
      ctx.fillStyle = silkFill;
      ctx.fill();
      ctx.restore();

      for (let row = 0; row < rows - 1; row += 1) {
        for (let col = 0; col < cols - 1; col += 1) {
          const i = row * cols + col;
          const p0 = projected[i];
          const p1 = projected[i + 1];
          const p2 = projected[i + cols + 1];
          const p3 = projected[i + cols];
          const zAvg = (particles[i].z + particles[i + 1].z + particles[i + cols].z + particles[i + cols + 1].z) * 0.25;
          const light = clamp(0.7 + zAvg / 110, 0.5, 1);
          const u = col / (cols - 1);
          const flowTint = 0.5 + 0.5 * Math.sin(flow * 1.4 + u * 7);

          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fillStyle = `rgba(${230 + 20 * light}, ${198 + 18 * light}, ${140 + 16 * flowTint}, ${0.22 + 0.18 * light})`;
          ctx.fill();
        }
      }

      // Vermillion long-edge ribbons (no rods).
      const paintRim = (rowA: number, rowB: number, color: string) => {
        ctx.beginPath();
        for (let col = 0; col < cols; col += 1) {
          const p = projected[rowA * cols + col];
          if (col === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        for (let col = cols - 1; col >= 0; col -= 1) {
          const p = projected[rowB * cols + col];
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      };
      paintRim(0, Math.min(1, rows - 1), "rgba(196, 78, 36, 0.88)");
      paintRim(Math.max(0, rows - 2), rows - 1, "rgba(176, 64, 28, 0.84)");

      // Soft traveling weave shimmer.
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.strokeStyle = "rgba(255, 244, 210, 0.95)";
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 5; k += 1) {
        const row = 2 + Math.floor(((k * 0.17 + flow * 0.08) % 1) * (rows - 4));
        ctx.beginPath();
        for (let col = 0; col < cols; col += 1) {
          const p = projected[row * cols + col];
          if (col === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.restore();
    };

    const tick = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      flow += dt * (reduce ? 0 : 0.85 + Math.hypot(mouseRef.current.vx, mouseRef.current.vy) * 8);
      if (!reduce) step(dt);
      else {
        // Keep a gentle static drape when motion is reduced.
        const { cols, rows, w, h } = sizeRef.current;
        particlesRef.current = buildRest(cols, rows, w, h, variant);
      }
      draw();
      listenersRef.current.forEach((listener) => listener());
      raf = requestAnimationFrame(tick);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    stage.addEventListener("pointermove", onPointer, { passive: true });
    stage.addEventListener("pointerenter", onPointer, { passive: true });
    stage.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      stage.removeEventListener("pointermove", onPointer);
      stage.removeEventListener("pointerenter", onPointer);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, [variant]);

  return (
    <SilkSurfaceContext.Provider value={api}>
      <div ref={stageRef} className={`silk-vessel silk-flowing silk-${variant}-vessel`}>
        <canvas ref={canvasRef} className="flowing-silk-canvas" aria-hidden="true" />
        <div className="silk-face silk-face-live">
          {nav ? <div className="silk-nav">{nav}</div> : null}
          <div className="silk-content">{children}</div>
        </div>
      </div>
    </SilkSurfaceContext.Provider>
  );
}
