import { describe, expect, it } from "vitest";
import { projectArtwork } from "../public/scene-assets/scene-effects.mjs";
import { poses } from "../public/scene-assets/character-motion.mjs";

describe("night portrait", () => {
  it.each([
    [1460, 920, .7, 1], [410, 639.6, .83, 2], [340, 442, .83, 3],
    [788, 1044, .7, 1], [1940, 820, .7, 2], [2580, 1100, .7, 1],
  ])("aligns CSS, the eye texture and hair at %d × %d", (w, h, x, dpr) => {
    const { canvas, buffer, view } = projectArtwork(w, h, x, .5, dpr);
    const scale = Math.max(w / 1672, h / 941);
    const [left, top, width, height] = canvas;
    const screenX = (px: number) => px * scale - (1672 * scale - w) * x;
    const screenY = (py: number) => py * scale - (941 * scale - h) / 2;
    expect(left + width).toBeCloseTo(w);
    expect(top + height).toBeCloseTo(h);
    expect(left + (1300 - view[0]) * width / view[2]).toBeCloseTo(screenX(1300));
    expect(top + (334 - view[1]) * height / view[3]).toBeCloseTo(screenY(334));
    expect(buffer[0] * buffer[1]).toBeLessThan(520000);
  });

  it("keeps only the slow, natural breathing, wind and blink", () => {
    expect(poses(0)[5]).toBe(0);
    expect(poses(4.3)[5]).toBeCloseTo(1);
    expect(poses(4.55)[5]).toBe(0);
    expect(poses(1)).toHaveLength(6);
    expect(poses(1)[4]).not.toBe(0);
  });
});
