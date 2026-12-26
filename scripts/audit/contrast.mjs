// Compare the specified foreground with real screenshot pixels behind the glyphs.
// Chromium only. A second capture hides the text fill without changing its layout.
import { PNG } from "pngjs";
import { launch, origins, screen, screens, ENGINE } from "./browser.mjs";
import { strict as assert } from "node:assert";

assert.equal(ENGINE, "chromium");
const browser = await launch();
const luminance = rgb => rgb.map(c => c / 255)
  .map(x => x <= .04045 ? x / 12.92 : ((x+.055)/1.055) ** 2.4)
  .reduce((sum,n,i) => sum + n * [.2126,.7152,.0722][i],0);
const failures = [];
try {
  for (const [stack,root] of Object.entries(origins)) {
    for (const [w,h] of screens) {
      const page = await browser.newPage(screen(w,h));
      await page.addInitScript(() => sessionStorage.setItem("dae-motion-paused","1"));
      await page.goto(root);
      await page.locator(".night-motion-toggle").filter({ hasText: "继续动效" }).waitFor();
      const fields = await page.evaluate(async () => {
        await document.fonts.ready;
        const items = [], walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const el = node.parentElement;
          if (!node.textContent.trim() || el.closest("script, style, .skip-link, .sr-only, .account-popover, .pet-head")) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          const css = getComputedStyle(el);
          const large = parseFloat(css.fontSize) >= (parseInt(css.fontWeight) >= 700 ? 18.667 : 24);
          const boxes = [...range.getClientRects()].map(box => [box.x, box.y, box.right, box.bottom]);
          if (boxes.length) items.push({
            text: node.textContent.trim().slice(0, 14), boxes, large,
            rgb: css.color.match(/\d+/g).map(Number).slice(0,3)
          });
        }
        return items;
      });
      const capture = async () => PNG.sync.read(await page.screenshot({fullPage:true}));
      const front = await capture();
      await page.addStyleTag({ content: "body * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }" });
      const back = await capture();
      assert.equal(front.width,back.width);
      assert.equal(front.height,back.height);
      const worst = {};
      for (const field of fields) {
        const fg = luminance(field.rgb);
        let min = Infinity;
        for (const [left,top,right,bottom] of field.boxes) {
          for (let x = Math.max(0,Math.floor(left)); x < Math.min(front.width,right); x++) {
            for (let y = Math.max(0,Math.floor(top)); y < Math.min(front.height,bottom); y++) {
              const i = (y * front.width + x) * 4;
              if (![0,1,2].some(c => Math.abs(front.data[i+c] - back.data[i+c]) >= 8)) continue;
              const bg = luminance([...back.data.subarray(i,i+3)]);
              min = Math.min(min, (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05));
            }
          }
        }
        const type = field.large ? "large" : "normal";
        if (min < (field.large ? 3 : 4.5)) failures.push([stack,w,field.text,min.toFixed(3)]);
        if (min < (worst[type]?.min ?? Infinity)) worst[type] = { min, text:field.text };
      }
      assert.ok(worst.large && worst.normal);
      console.log(stack, w, fields.length, worst.normal.min.toFixed(3), worst.normal.text, worst.large.min.toFixed(3), worst.large.text);
      await page.close();
    }
  }
  assert.deepEqual(failures,[]);
} finally { await browser.close(); }
