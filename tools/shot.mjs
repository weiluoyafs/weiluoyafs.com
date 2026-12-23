/**
 * Accurate screenshots via CDP (no CLI window-size minimum-width quirk).
 * Usage: node tools/shot.mjs <page> <width> <height> <out.png> [fullPage]
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PAGE = process.argv[2] || "index.html";
const WIDTH = Number(process.argv[3] || 390);
const HEIGHT = Number(process.argv[4] || 844);
const OUT = process.argv[5] || "shot.png";
const FULL = process.argv[6] === "full";
const PORT = 9334;
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.env.SITE_BASE || "http://127.0.0.1:8123";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const userDataDir = path.join(os.tmpdir(), "chrome-veloria-shot");
fs.mkdirSync(userDataDir, { recursive: true });
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${userDataDir}`,
  "--no-first-run", "--no-default-browser-check", "about:blank",
], { stdio: "ignore" });

try {
  for (let i = 0; i < 40; i += 1) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {}
    await sleep(250);
  }
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener("open", resolve); ws.addEventListener("error", reject); });

  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
  });
  const send = (method, params = {}) => {
    const i = ++id;
    ws.send(JSON.stringify({ id: i, method, params }));
    return new Promise((r) => pending.set(i, r));
  };

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: WIDTH < 768,
  });
  await send("Page.navigate", { url: `${BASE}/${PAGE}` });
  await sleep(2200);

  const metrics = await send("Page.getLayoutMetrics");
  const shot = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: FULL,
    clip: FULL ? {
      x: 0, y: 0,
      width: Math.ceil(metrics.cssContentSize.width),
      height: Math.min(Math.ceil(metrics.cssContentSize.height), 16000),
      scale: 1,
    } : undefined,
  });
  fs.writeFileSync(OUT, Buffer.from(shot.data, "base64"));
  console.log(`wrote ${OUT} (viewport ${WIDTH}x${HEIGHT}${FULL ? " fullpage " + Math.ceil(metrics.cssContentSize.height) + "px" : ""})`);
  ws.close();
} finally {
  chrome.kill();
}
