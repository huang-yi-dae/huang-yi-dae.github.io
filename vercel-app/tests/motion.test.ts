import { describe, expect, it } from "vitest";
import { projectArtwork } from "../public/scene-assets/scene-effects.mjs";
import { poses, LOOP_SECONDS } from "../public/scene-assets/character-motion.mjs";

describe("night portrait", () => {
  it.each([
    [1460, 920, .7, 1], [410, 639.6, .83, 2], [340, 442, .83, 3],
    [788, 1044, .7, 1], [1940, 820, .7, 2], [2580, 1100, .7, 1],
  ])("aligns CSS and the portrait hair at %d × %d", (w, h, x, dpr) => {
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

  it("loops only the hair through a smooth, bounded breeze", () => {
    expect(poses(0)).toEqual([0, 0, 0, 0]);
    expect(poses(LOOP_SECONDS)).toEqual(poses(0));
    expect(poses(1)).toHaveLength(4);
    expect(poses(2)[0]).toBeCloseTo(1);
    expect(poses(6)[0]).toBeCloseTo(-1);
    for (let t = 0; t < LOOP_SECONDS; t += .03) {
      const pose = poses(t);
      pose.forEach((value, i) => {
        expect(Math.abs(value)).toBeLessThanOrEqual(1);
        expect(poses(t + LOOP_SECONDS)[i]).toBeCloseTo(value, 12);
      });
    }
  });
});
