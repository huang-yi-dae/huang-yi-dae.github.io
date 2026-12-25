import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import katex from "katex";

// Produce MathML ahead of time so the static Pages build remains dependency-free.
const dir = path.join(process.cwd(), "content", "writing");
const rendered = Object.create(null);
for (const file of (await readdir(dir)).filter((name) => name.endsWith(".md")).sort()) {
  const source = await readFile(path.join(dir, file), "utf8");
  for (const block of source.matchAll(/^```latex\r?\n([\s\S]*?)^\s*```\s*$/gm)) {
    for (const expression of block[1].split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean)) {
      rendered[expression] = katex.renderToString(expression, {
        displayMode: true, output: "mathml", trust: false, strict: "ignore", throwOnError: true,
      });
    }
  }
}
await writeFile(path.join(process.cwd(), "content", "math-rendered.json"), JSON.stringify(rendered, null, 2) + "\n");
