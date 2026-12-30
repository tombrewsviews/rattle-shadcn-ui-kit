#!/usr/bin/env node
// Browser tests over the demo pages (demo/out/*.html via file://), in light and dark.
//
// For every page and theme:
//   1. load it; fail on any console error, uncaught exception or failed resource, and on any
//      inline script or inline event handler (the kit and the demo must run under a strict CSP);
//   2. run the alignment checker (tests/lib/alignment.mjs);
//   3. if tests/<page>.test.mjs exists, run each of its tests in a fresh tab.
//
// usage: node tests/run.mjs [PAGE...] [--shots DIR] [--theme light|dark]
//   PAGE      page names (file names without .html), default: all
//   --shots   save a full-width screenshot of every page and theme into DIR
// A test module default-exports { "test name": async ({ page, assert, theme, url, open }) => {...} }.
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launch } from "./lib/chrome.mjs";
import { checkAlignment } from "./lib/alignment.mjs";
import assert from "./lib/assert.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// DEMO_OUT is relative to castanet-ui (as for `scripts/rattle build-demo OUT`).
const out = resolve(join(here, ".."), process.env.DEMO_OUT || "demo/out");

const args = process.argv.slice(2);
let shots = null;
let themes = ["light", "dark"];
const only = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--shots") shots = resolve(args[++i]);
  else if (args[i] === "--theme") themes = [args[++i]];
  else only.push(args[i].replace(/\.html$/, ""));
}
if (!existsSync(out)) {
  console.error(`no demo output at ${out}: run scripts/rattle build-demo first`);
  process.exit(2);
}
if (shots) mkdirSync(shots, { recursive: true });

const pages = readdirSync(out)
  .filter((f) => f.endsWith(".html"))
  .map((f) => f.slice(0, -5))
  .filter((p) => !only.length || only.includes(p))
  .sort((a, b) => (a === "index" ? -1 : b === "index" ? 1 : a.localeCompare(b)));
if (!pages.length) {
  console.error("no pages to test");
  process.exit(2);
}

const browser = await launch();
console.log(`${browser.version}, ${pages.length} pages, themes: ${themes.join(", ")}`);

let passed = 0;
const failures = [];
const record = (label, err) => {
  if (err) {
    failures.push({ label, err });
    console.log(`  FAIL ${label}\n       ${String(err && err.message ? err.message : err).split("\n").join("\n       ")}`);
  } else {
    passed++;
    if (process.env.VERBOSE) console.log(`  ok   ${label}`);
  }
};

async function open(name, theme) {
  const page = await browser.newPage({ colorScheme: theme });
  await page.goto(pathToFileURL(join(out, `${name}.html`)).href);
  await page.setTheme(theme);
  await page.settle();
  return page;
}

for (const theme of themes) {
  console.log(`\n== ${theme}`);
  for (const name of pages) {
    let page;
    try {
      page = await open(name, theme);
      if (shots) await page.screenshot(join(shots, `${name}-${theme}.png`), { fullPage: true });
      const align = await checkAlignment(page);
      assert.deepEqual(page.errors, [], `console errors on ${name}`);
      // CSP-safe: no inline <script> and no inline event handler attributes.
      const inline = await page.eval(() => {
        const found = [];
        document.querySelectorAll("script:not([src])").forEach(() => found.push("<script> without src"));
        document.querySelectorAll("*").forEach((el) => {
          for (const a of el.attributes) if (/^on/i.test(a.name)) found.push(`${el.tagName.toLowerCase()}[${a.name}]`);
        });
        return found;
      });
      assert.deepEqual(inline, [], `inline script on ${name}`);
      record(`${name} [${theme}] loads without errors`);
      if (align.problems.length) record(`${name} [${theme}] alignment (${align.rows} rows)`, new Error(align.problems.join("\n")));
      else record(`${name} [${theme}] alignment (${align.rows} rows)`);
    } catch (err) {
      record(`${name} [${theme}] loads`, err);
    } finally {
      if (page) await page.close();
    }

    const file = join(here, `${name}.test.mjs`);
    if (!existsSync(file)) continue;
    let mod;
    try {
      mod = await import(pathToFileURL(file).href);
    } catch (err) {
      // One broken test file must not stop everyone else's run.
      record(`${name} [${theme}] tests/${name}.test.mjs loads`, err);
      continue;
    }
    for (const [title, fn] of Object.entries(mod.default || {})) {
      let tp;
      try {
        tp = await open(name, theme);
        await fn({ page: tp, assert, theme, url: pathToFileURL(join(out, `${name}.html`)).href, open: (n) => open(n, theme) });
        assert.deepEqual(tp.errors, [], "console errors during the test");
        record(`${name} [${theme}] ${title}`);
      } catch (err) {
        record(`${name} [${theme}] ${title}`, err);
      } finally {
        if (tp) await tp.close();
      }
    }
  }
}

await browser.close();
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log("failed:\n" + failures.map((f) => `  - ${f.label}`).join("\n"));
  process.exit(1);
}
