// node-repl 友好的运行器：不使用 process / import.meta，路径全部显式传入。
// 换机器只改下面两行，或调用 configure({ root, chrome })。
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import WebSocket from "ws";

// 实验工程根目录（index.html / src / vendor 所在处）
export let ROOT = "C:/Users/Lenovo/.qoder/skills/chemlab-experiment/reference/src-cl2";
// 无头 Chromium 的可执行文件（Playwright 装的那份）
let CHROME = "C:/Users/Lenovo/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe";

export function configure(o = {}) {
  if (o.root) ROOT = o.root;
  if (o.chrome) CHROME = o.chrome;
  return { ROOT, CHROME };
}

const read = (p) => readFileSync(join(ROOT, p), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function build(outFile = "实验.html") {
  let html = read("index.html");
  const css = read("style.css");
  const three = read("vendor/three.min.js");

  html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`);
  html = html.replace('<script src="vendor/three.min.js"></script>', () => `<script>\n${three}\n</script>`);

  const files = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)].map((m) => m[1]);
  for (const extra of ["vendor/GLTFLoader.js", "vendor/chemlab-models.js", "assets/hand.b64.js"]) {
    if (html.includes(`<script src="${extra}"></script>`)) files.push(extra);
  }
  for (const f of files) {
    html = html.replace(`<script src="${f}"></script>`, () => `<script>\n${read(f)}\n</script>`);
  }

  const out = join(ROOT, outFile);
  writeFileSync(out, html);
  return { out, kb: Math.round(html.length / 1024), inlined: files };
}

export function buildLabTest(outFile = "_labtest.html") {
  let html = read("tools/labtest.html");
  const files = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  for (const f of files) {
    html = html.replace(`<script src="${f}"></script>`, () => `<script>\n${read(f)}\n</script>`);
  }
  const out = join(ROOT, outFile);
  writeFileSync(out, html);
  return { out, kb: Math.round(html.length / 1024), inlined: files };
}

export async function shot(opts = {}) {
  const {
    page = "index.html",
    actions = [],
    w = 1440,
    h = 900,
    port = 9333,
    dpr = 1,
    chrome = CHROME
  } = opts;

  const profile = mkdtempSync(join(tmpdir(), "cdp-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--remote-debugging-port=" + port,
    "--user-data-dir=" + profile,
    "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    "--hide-scrollbars", "--mute-audio",
    "--enable-unsafe-swiftshader", "--use-angle=swiftshader",
    "--allow-file-access-from-files",
    "--force-device-scale-factor=" + dpr,
    "--window-size=" + w + "," + h,
    "about:blank"
  ], { stdio: "ignore" });

  const result = { logs: [], evals: [], shots: [] };
  let ws = null;
  try {
    let wsUrl = null;
    for (let i = 0; i < 80; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await r.json();
        const t = list.find((x) => x.type === "page");
        if (t && t.webSocketDebuggerUrl) { wsUrl = t.webSocketDebuggerUrl; break; }
      } catch {}
      await sleep(250);
    }
    if (!wsUrl) throw new Error("chrome did not expose a page target");

    ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id); pending.delete(m.id);
        m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
      } else if (m.method === "Runtime.consoleAPICalled") {
        const t = m.params.type;
        if (t === "error" || t === "warning") {
          result.logs.push("[console." + t + "] " + m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
        }
      } else if (m.method === "Runtime.exceptionThrown") {
        const d = m.params.exceptionDetails;
        result.logs.push("[exception] " + (d.exception?.description || d.text));
      } else if (m.method === "Log.entryAdded") {
        result.logs.push("[log." + m.params.entry.level + "] " + m.params.entry.text);
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });

    await send("Runtime.enable");
    await send("Log.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: false });

    const url = /^https?:/.test(page)
      ? page
      : pathToFileURL(resolve(ROOT, page.split("?")[0])).href + (page.includes("?") ? "?" + page.split("?")[1] : "");
    await send("Page.navigate", { url });
    await sleep(1200);

    for (const a of actions) {
      if (a.wait) await sleep(a.wait);
      else if (a.shot) {
        const p = { format: "png", captureBeyondViewport: false };
        if (a.clip) p.clip = { x: a.clip[0], y: a.clip[1], width: a.clip[2], height: a.clip[3], scale: a.clip[4] || 1 };
        const r = await send("Page.captureScreenshot", p);
        const abs = resolve(ROOT, a.shot);
        mkdirSync(dirname(abs), { recursive: true });
        writeFileSync(abs, Buffer.from(r.data, "base64"));
        result.shots.push(a.shot);
      } else if (a.eval) {
        const r = await send("Runtime.evaluate", {
          expression: a.eval, returnByValue: true, awaitPromise: true, userGesture: true
        });
        if (r.exceptionDetails) {
          result.logs.push("[eval] " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
        } else if (r.result && r.result.value !== undefined) {
          result.evals.push(r.result.value);
        }
      }
    }
  } finally {
    try { ws && ws.close(); } catch {}
    proc.kill();
    await sleep(300);
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
  return result;
}

export function readJson(relPath) {
  return JSON.parse(read(relPath));
}
