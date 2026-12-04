import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(HERE, p), "utf8");

let html = read("index.html");
const css = read("style.css");
const three = read("vendor/three.min.js");

html = html.replace('<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);
html = html.replace(
  '<script src="vendor/three.min.js"></script>',
  `<script>\n${three}\n</script>`
);

const files = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)].map((m) => m[1]);
for (const extra of ["vendor/GLTFLoader.js", "vendor/chemlab-models.js", "assets/hand.b64.js"]) {
  if (html.includes(`<script src="${extra}"></script>`)) files.push(extra);
}
for (const f of files) {
  html = html.replace(`<script src="${f}"></script>`, `<script>\n${read(f)}\n</script>`);
}

const out = join(HERE, "..", process.argv[2] || "实验.html");   // 用法: node tools/build.mjs "名字.html"
writeFileSync(out, html);
console.log("built", out, (html.length / 1024).toFixed(0) + " KB");
