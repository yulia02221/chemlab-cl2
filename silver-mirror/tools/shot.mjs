import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const CHROME = process.env.CHROME ||
  "C:\\Users\\Lenovo\\AppData\\Local\\ms-playwright\\chromium-1208\\chrome-win64\\chrome.exe";
const PORT = Number(process.env.CDP_PORT || 9333);

const page = process.argv[2] || "index.html";
const scriptPath = process.argv[3] || "steps.json";
const W = Number(process.argv[4] || 1440);
const H = Number(process.argv[5] || 900);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), "cdp-"));
const chrome = spawn(CHROME, [
  "--headless=new",
  "--remote-debugging-port=" + PORT,
  "--user-data-dir=" + profile,
  "--no-first-run", "--no-default-browser-check", "--disable-extensions",
  "--hide-scrollbars", "--mute-audio",
  "--enable-unsafe-swiftshader",
  "--use-angle=swiftshader",
  "--allow-file-access-from-files",
  "--force-device-scale-factor=1",
  "--window-size=" + W + "," + H,
  "about:blank"
], { stdio: "ignore" });

let wsUrl = null;
for (let i = 0; i < 80; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
    const list = await r.json();
    const t = list.find((x) => x.type === "page");
    if (t && t.webSocketDebuggerUrl) { wsUrl = t.webSocketDebuggerUrl; break; }
  } catch {}
  await sleep(250);
}
if (!wsUrl) { console.error("chrome did not expose a page target"); process.exit(1); }

const ws = new WebSocket(wsUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result);
  } else if (m.method === "Runtime.consoleAPICalled") {
    const t = m.params.type;
    if (t === "error" || t === "warning") {
      logs.push("[console." + t + "] " + m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    }
  } else if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    logs.push("[exception] " + (d.exception?.description || d.text));
  } else if (m.method === "Log.entryAdded") {
    logs.push("[log." + m.params.entry.level + "] " + m.params.entry.text);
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
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });

const url = /^https?:/.test(page) ? page : pathToFileURL(resolve(ROOT, page)).href;
await send("Page.navigate", { url });
await sleep(1200);

const actions = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(ROOT, scriptPath), "utf8"));

async function shoot(outPath) {
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  const abs = resolve(ROOT, outPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, Buffer.from(r.data, "base64"));
  console.log("shot " + outPath);
}

for (const a of actions) {
  if (a.wait) await sleep(a.wait);
  else if (a.shot) await shoot(a.shot);
  else if (a.eval) {
    const r = await send("Runtime.evaluate", {
      expression: a.eval, returnByValue: true, awaitPromise: true, userGesture: true
    });
    if (r.exceptionDetails) logs.push("[eval] " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    else if (r.result && r.result.value !== undefined) console.log("eval -> " + JSON.stringify(r.result.value));
  }
}

if (logs.length) { console.log("--- page messages ---"); logs.forEach((l) => console.log(l)); }
else console.log("no console errors");

ws.close();
chrome.kill();
await sleep(300);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
