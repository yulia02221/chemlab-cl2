/* tools/port-chemlab.mjs — 把资源包的 ESM 模型转成经典脚本，用全局 THREE 运行 */
import fs from "node:fs";
import path from "node:path";

const SRC = process.argv[2];
const OUT = process.argv[3];

// 依赖顺序（被依赖者在前）
const ORDER = [
  "glassware.js",
  "bench-components.js",
  "bench-tool-models.js",
  "bench-tools.js",
  "meter-shapes.js",
  "meter-instruments.js",
  "meter-models.js",
  "meters.js",
  "kits.js",
  "supplement.js",
  "classroom.js",
  "equipment.js",
  "instruments.js"
];

const dir = path.join(SRC, "models");

function strip(src, file) {
  let s = src;

  // JSON 导入：内联成对象
  s = s.replace(/^import\s+(\w+)\s+from\s+['"]([^'"]+\.json)['"]\s+with\s*\{[^}]*\}\s*;?\s*$/gm,
    (m, name, rel) => {
      const p = path.join(dir, rel);
      const json = fs.readFileSync(p, "utf8");
      return `const ${name} = ${json};`;
    });

  // 其余 import 全部删除（同作用域符号直接可见）
  s = s.replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?[ \t]*$/gm, "");

  // export { ... }; 语句删除
  s = s.replace(/^export\s*\{[^}]*\}\s*;?[ \t]*$/gm, "");
  // export default 去掉前缀
  s = s.replace(/^export\s+default\s+/gm, "");
  // export const/function/class/let/var
  s = s.replace(/^export\s+(?=(const|let|var|function|class|async))/gm, "");

  return `\n/* ===== ${file} ===== */\n` + s;
}

function exportedNames(src) {
  const names = new Set();
  for (const m of src.matchAll(/^export\s+(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) names.add(m[1]);
  for (const m of src.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    m[1].split(",").forEach((p) => {
      const t = p.trim();
      if (!t) return;
      const parts = t.split(/\s+as\s+/);
      names.add((parts[1] || parts[0]).trim());
    });
  }
  return [...names];
}

let body = "";
const missing = [];

for (const f of ORDER) {
  const p = path.join(dir, f);
  if (!fs.existsSync(p)) { missing.push(f); continue; }
  const src = fs.readFileSync(p, "utf8");
  const names = exportedNames(src);
  const inner = strip(src, f);
  const ret = names.map((n) => "    " + n + ": " + n).join(",\n");
  const expose = names.map((n) => "  var " + n + " = __m." + n + ";").join("\n");
  body += "\nvar __m = (function () {" + inner + "\n  return {\n" + ret + "\n  };\n})();\n" + expose + "\n";
}

const api = ["createInstrument", "updateLiquid", "updateTiltedLiquid", "instrumentBounds", "pourAngleForVolume"]
  .filter((n) => new RegExp("(function|const|let|var)\\s+" + n + "\\b").test(body));

const out = `/* 由 tools/port-chemlab.mjs 自动生成：ChemLab 器材模型（经典脚本版） */
(function () {
  "use strict";
  var THREE = window.THREE;
  if (!THREE) { console.error("ChemLab: 需要先加载 three"); return; }
${body}
  window.ChemLab = {
    THREE: THREE,
${api.map((n) => "    " + n + ": " + n).join(",\n")}
  };
})();
`;

fs.writeFileSync(OUT, out);
console.log("written", OUT, (out.length / 1024).toFixed(0) + " KB");
if (missing.length) console.log("missing:", missing.join(", "));
console.log("api:", api.join(", "));
