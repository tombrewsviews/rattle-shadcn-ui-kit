// Minimal headless Chrome driver over the DevTools protocol (no dependencies: Node's global
// WebSocket and fetch). One browser per run; each test gets a fresh page (tab).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

export function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const found = CANDIDATES.find((p) => existsSync(p));
  if (!found) throw new Error("no Chrome found: set CHROME=/path/to/chrome");
  return found;
}

class Connection {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Set();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject, method } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${method}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const l of this.listeners) l(msg);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify(payload));
    });
  }
}

export async function launch() {
  const dir = mkdtempSync(join(tmpdir(), "castanet-chrome-"));
  const proc = spawn(
    findChrome(),
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${dir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-extensions",
      "--allow-file-access-from-files",
      "--hide-scrollbars",
      "--force-color-profile=srgb",
      // Test tabs are background tabs: keep their timers and animations at full speed.
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );
  let port = 0;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    const file = join(dir, "DevToolsActivePort");
    if (existsSync(file)) port = Number(readFileSync(file, "utf8").split("\n")[0]);
  }
  if (!port) throw new Error("Chrome did not start (no DevToolsActivePort)");
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  const conn = new Connection(ws);
  return {
    version: version.Browser,
    newPage: (opts) => Page.create(conn, opts),
    async close() {
      try {
        await conn.send("Browser.close");
      } catch {}
      ws.close();
      proc.kill();
      await sleep(200);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export class Page {
  static async create(conn, { width = 1280, height = 900, colorScheme = "light" } = {}) {
    const { targetId } = await conn.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await conn.send("Target.attachToTarget", { targetId, flatten: true });
    const page = new Page(conn, targetId, sessionId);
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    await page.send("Log.enable");
    await page.send("Page.bringToFront");
    await page.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: colorScheme }] });
    return page;
  }

  constructor(conn, targetId, sessionId) {
    this.conn = conn;
    this.targetId = targetId;
    this.sessionId = sessionId;
    this.errors = [];
    this.events = [];
    this.listener = (msg) => {
      if (msg.sessionId !== sessionId) return;
      this.events.push(msg);
      if (msg.method === "Runtime.exceptionThrown") {
        const d = msg.params.exceptionDetails;
        this.errors.push(`exception: ${d.exception?.description || d.text}`);
      } else if (msg.method === "Runtime.consoleAPICalled" && (msg.params.type === "error" || msg.params.type === "assert")) {
        this.errors.push(`console.${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
      } else if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
        this.errors.push(`log: ${msg.params.entry.text} ${msg.params.entry.url || ""}`);
      }
    };
    conn.listeners.add(this.listener);
  }

  send(method, params) {
    return this.conn.send(method, params, this.sessionId);
  }

  waitFor(method, timeout = 5000) {
    const start = this.events.length;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        clearInterval(iv);
        reject(new Error(`timeout waiting for ${method}`));
      }, timeout);
      const iv = setInterval(() => {
        const ev = this.events.slice(start).find((e) => e.method === method);
        if (ev) {
          clearTimeout(t);
          clearInterval(iv);
          resolve(ev);
        }
      }, 10);
    });
  }

  async goto(url) {
    // Await both together: if the navigate reply is slow (a loaded machine), a load timeout must
    // reject this call, not surface as an unhandled rejection that kills the whole run.
    const loaded = this.waitFor("Page.loadEventFired", 30000);
    await Promise.all([this.send("Page.navigate", { url }), loaded]);
    await this.eval("document.fonts ? document.fonts.ready.then(() => true) : true");
  }

  /** Evaluates an expression or a function (called with `args`) in the page; returns its value. */
  async eval(fnOrExpr, ...args) {
    const expression =
      typeof fnOrExpr === "function" ? `(${fnOrExpr.toString()})(...${JSON.stringify(args)})` : fnOrExpr;
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(`eval failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    }
    return r.result.value;
  }

  /** Waits until the function/expression returns a truthy value. */
  async until(fnOrExpr, { timeout = 3000, message } = {}, ...args) {
    const start = Date.now();
    for (;;) {
      const v = await this.eval(fnOrExpr, ...args);
      if (v) return v;
      if (Date.now() - start > timeout) throw new Error(message || `timed out waiting for ${fnOrExpr}`);
      await sleep(25);
    }
  }

  async setTheme(theme) {
    await this.eval((t) => {
      document.documentElement.classList.toggle("dark", t === "dark");
      document.documentElement.classList.toggle("light", t === "light");
    }, theme);
  }

  /** Centre of the first element matching `selector` (viewport px), scrolling it into view. */
  async center(selector) {
    const c = await this.eval((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "center" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, selector);
    if (!c) throw new Error(`no element for ${selector}`);
    return c;
  }

  async mouse(type, x, y, button = "left") {
    await this.send("Input.dispatchMouseEvent", { type, x, y, button, clickCount: type === "mouseMoved" ? 0 : 1, buttons: type === "mousePressed" ? 1 : 0 });
  }

  /** Real mouse click (pointer events, focus, click) at an element's centre or at {x, y}. */
  async click(target) {
    const { x, y } = typeof target === "string" ? await this.center(target) : target;
    await this.mouse("mouseMoved", x, y);
    await this.mouse("mousePressed", x, y);
    await this.mouse("mouseReleased", x, y);
  }

  async hover(selector) {
    const { x, y } = await this.center(selector);
    await this.mouse("mouseMoved", x, y);
  }

  /** Presses a key: "Enter", "Escape", "ArrowDown", "Tab", "Shift+Tab", "a", " " ... */
  async press(combo) {
    const parts = combo.split("+");
    const key = parts.pop();
    const modifiers = (parts.includes("Alt") ? 1 : 0) | (parts.includes("Control") ? 2 : 0) | (parts.includes("Meta") ? 4 : 0) | (parts.includes("Shift") ? 8 : 0);
    const alnum = /^[a-z0-9]$/i.test(key);
    const info = KEYS[key] || { code: alnum ? (/\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`) : "", keyCode: alnum ? key.toUpperCase().charCodeAt(0) : 0 };
    const text = key.length === 1 ? key : info.text;
    const base = { key, code: info.code, windowsVirtualKeyCode: info.keyCode, nativeVirtualKeyCode: info.keyCode, modifiers };
    await this.send("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", ...base, text, unmodifiedText: text });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  }

  async type(text) {
    for (const ch of text) await this.press(ch);
  }

  /** Waits for running animations (and two frames) to settle. */
  async settle() {
    await this.eval(
      "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(async () => { await Promise.all(document.getAnimations().filter(a => a.effect && isFinite(a.effect.getComputedTiming().endTime)).map(a => a.finished.catch(() => {}))); r(true); })))"
    );
  }

  /** PNG of the viewport, or of the whole page (up to 8000px) with { fullPage: true }. */
  async screenshot(path, { fullPage = false } = {}) {
    let params = { format: "png" };
    if (fullPage) {
      const size = await this.eval(() => ({ w: document.documentElement.clientWidth, h: Math.min(8000, document.documentElement.scrollHeight) }));
      params = { ...params, captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.w, height: size.h, scale: 1 } };
    }
    const { data } = await this.send("Page.captureScreenshot", params);
    writeFileSync(path, Buffer.from(data, "base64"));
  }

  async close() {
    this.conn.listeners.delete(this.listener);
    try {
      await this.conn.send("Target.closeTarget", { targetId: this.targetId });
    } catch {}
  }
}

const KEYS = {
  Enter: { code: "Enter", keyCode: 13, text: "\r" },
  Escape: { code: "Escape", keyCode: 27 },
  Tab: { code: "Tab", keyCode: 9 },
  " ": { code: "Space", keyCode: 32 },
  ArrowDown: { code: "ArrowDown", keyCode: 40 },
  ArrowUp: { code: "ArrowUp", keyCode: 38 },
  ArrowLeft: { code: "ArrowLeft", keyCode: 37 },
  ArrowRight: { code: "ArrowRight", keyCode: 39 },
  Home: { code: "Home", keyCode: 36 },
  End: { code: "End", keyCode: 35 },
  PageUp: { code: "PageUp", keyCode: 33 },
  PageDown: { code: "PageDown", keyCode: 34 },
  Backspace: { code: "Backspace", keyCode: 8 },
};
