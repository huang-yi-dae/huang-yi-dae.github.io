// Assert that the actual WebGL render changes only the four hair regions.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
});
try {
  const roots = process.argv.slice(2);
  for (const root of roots.length ? roots : ["http://127.0.0.1:4210"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(root);
    await page.waitForSelector("[data-motion-running] canvas[data-character-motion]");
    const result = await page.evaluate(async () => {
      const module = await import("/scene-assets/character-motion.mjs?v=wallpaper-20261231");
      const image = new Image();
      image.src = "/scene-assets/night.webp";
      await image.decode();
      const portrait = await module.portraitTexture(image);
      const canvas = document.createElement("canvas");
      const w = canvas.width = 1672, h = canvas.height = 941;
      const gl = canvas.getContext("webgl", { alpha: true, depth: false, antialias: false });
      const renderer = module.createCharacter(gl, portrait);
      renderer.resize([0, 0, w, h]);
      const read = t => {
        renderer.draw(t);
        const rgba = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        return rgba;
      };
      const frames = [0, 2, 4, 6, 8].map(read);
      const masks = [[1232,205,108,40],[1146,316,42,49],[1161,459,36,65],[1526,429,40,82]];
      let changed=0, outside=0, fixedFace=0, fixedBody=0, loop=0;
      for (let i=0; i<frames[0].length; i+=4) {
        const px = i/4 % w+.5, py = h-Math.floor(i/4/w)-.5;
        const differs = frames.slice(1,4).some(frame => [0,1,2,3].some(k => Math.abs(frame[i+k]-frames[0][i+k])>1));
        if ([0,1,2,3].some(k => frames[4][i+k]!==frames[0][i+k])) loop++;
        if (!differs) continue;
        changed++;
        if (!masks.some(([x,y,rx,ry])=>((px-x)/rx)**2+((py-y)/ry)**2<1.01)) outside++;
        if (px>=1200 && px<=1430 && py>=250 && py<=500) fixedFace++;
        if (py>=535) fixedBody++;
      }
      renderer.dispose(); portrait.close?.();
      return { changed, outside, fixedFace, fixedBody, loop };
    });
    assert.ok(result.changed>500, "hair must visibly move");
    assert.equal(result.outside, 0, "only specified hair regions may move");
    assert.equal(result.fixedFace, 0, "face and eyes remain still");
    assert.equal(result.fixedBody, 0, "body remains still");
    assert.equal(result.loop, 0, "loop endpoint pixels match");
    assert.deepEqual(errors, []);
    console.log("PASS", root, result);
    await page.screenshot({ path: "/tmp/wallpaper-desktop.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: "/tmp/wallpaper-mobile.png" });
    await page.close();
  }
} finally { await browser.close(); }
