import { describe, expect, it } from "vitest";
import { projectArtwork } from "../public/scene-assets/scene-effects.mjs";
import { poses } from "../public/scene-assets/character-motion.mjs";

describe("night portrait", () => {
  it.each([
    [1460, 920, .7, 1], [410, 639.6, .83, 2], [340, 442, .83, 3],
    [788, 1044, .7, 1], [1940, 820, .7, 2], [2580, 1100, .7, 1],
  ])("aligns CSS, the eye texture and hair at %d × %d", (w, h, x, dpr) => {
    const { canvas, buffer, hair, view } = projectArtwork(w, h, x, .5, dpr);
    const scale = Math.max(w / 1672, h / 941);
    const [left, top, width, height] = canvas;
    const screenX = (px: number) => px * scale - (1672 * scale - w) * x;
    const screenY = (py: number) => py * scale - (941 * scale - h) / 2;
    expect(left + width).toBeCloseTo(w);
    expect(top + height).toBeCloseTo(h);
    expect(left + (1300 - view[0]) * width / view[2]).toBeCloseTo(screenX(1300));
    expect(top + (334 - view[1]) * height / view[3]).toBeCloseTo(screenY(334));
    expect(hair[0]).toBeCloseTo(screenX(1195));
    expect(hair[1]).toBeCloseTo(screenY(180));
    expect(hair[3]).toBeGreaterThanOrEqual(44);
    expect(buffer[0] * buffer[1]).toBeLessThan(520000);
  });

  it("keeps a brief natural blink and a longer response to petting", () => {
    expect(poses(0, 10)[6]).toBe(0);
    expect(poses(4.3, 10)[6]).toBeCloseTo(1);
    expect(poses(4.55, 10)[6]).toBe(0);
    expect(poses(1, .33).slice(-2)).toEqual([2.2, 1]);
    expect(poses(2, 1.25).slice(-2)).toEqual([0, 0]);
  });
});
