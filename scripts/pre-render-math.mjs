import { readFile, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import katex from "katex";
import { renderMarkdown } from "../vercel-app/lib/markdown.mjs";

// Pages runs on Node alone. Generate MathML and image dimensions when editing the source.
const posts = JSON.parse(await readFile("content/posts.json", "utf8"));
const math = Object.create(null), figures = Object.create(null);
for (const { slug } of posts) {
  const source = await readFile(`content/writing/${slug}.md`, "utf8");
  renderMarkdown(source, {
    onFormula(tex, displayMode, key) {
      math[key] ??= katex.renderToString(tex, {
        displayMode, output: "mathml", trust: false, strict: "ignore", throwOnError: true,
        macros: { "\\*": "\\ast" }
      });
    },
    onFigure(src) {
      const png = readFileSync(path.join("vercel-app/public", src));
      if (png.toString("ascii", 1, 4) !== "PNG" || png.toString("ascii", 12, 16) !== "IHDR") {
        throw new Error(`Expected PNG at ${src}`);
      }
      figures[src] = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
    }
  });
}

for (const [name, data] of [["math-rendered", math], ["figure-sizes", figures]]) {
  const file = `content/${name}.json`;
  const output = JSON.stringify(data, null, 2) + "\n";
  if (!process.argv.includes("--check")) await writeFile(file, output);
  else if (output !== await readFile(file, "utf8")) throw new Error(`Regenerate ${file} using node scripts/pre-render-math.mjs`);
}
