// Navigation Menu: ARIA wiring, hover (delay, skip delay, close delay) and click, the shared
// viewport (content moved in, sized by the CSS vars, data-motion between items), viewport=false,
// keyboard (← → between items, ↓ / Tab into the panel, arrows inside, Shift+Tab back, Escape),
// indicator, active link, trigger style on links, idempotent init.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const isOpen = (page, id) => page.eval((i) => document.getElementById(i).dataset.state === "open" && !document.getElementById(i).hidden, id);
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);

export default {
  "ARIA: trigger aria-expanded / aria-controls, content labelled by the trigger, nav label": async ({ page, assert }) => {
    assert.equal(await attr(page, "#vp-nav", "aria-label"), "Main");
    assert.equal(await attr(page, "#vp-trigger-home", "aria-expanded"), "false");
    assert.equal(await attr(page, "#vp-trigger-home", "aria-controls"), "vp-content-home");
    assert.equal(await attr(page, "#vp-content-home", "aria-labelledby"), "vp-trigger-home");
    assert.equal(await page.eval(() => document.getElementById("vp-content-home").parentElement.dataset.slot), "navigation-menu-viewport", "moved into the viewport");
    assert.equal(await page.eval(() => document.getElementById("nv-content-home").parentElement.dataset.slot), "navigation-menu-item", "stays in its item without a viewport");
  },

  "click toggles; the viewport opens under the menu sized to the panel": async ({ page, assert }) => {
    await page.click("#vp-trigger-home");
    await page.until(() => document.getElementById("vp-content-home").dataset.state === "open");
    await page.settle();
    assert.equal(await attr(page, "#vp-trigger-home", "aria-expanded"), "true");
    assert.equal(await attr(page, "#vp-trigger-home", "data-state"), "open");
    const vp = "#vp-nav [data-slot='navigation-menu-viewport']";
    assert.equal(await attr(page, vp, "data-state"), "open");
    const nav = await rect(page, "#vp-nav");
    const v = await rect(page, vp);
    const c = await rect(page, "#vp-content-home");
    assert.near(v.top, nav.bottom + 6, 1, "mt-1.5 under the menu");
    assert.near(v.left, nav.left, 1);
    assert.near(v.width, c.width, 1, "viewport width = the panel width (border-box, as Radix)");
    assert.near(v.height, c.height, 1);
    assert.equal(await style(page, "#vp-trigger-home .cn-navigation-menu-trigger-icon", "rotate"), "180deg", "chevron rotated");
    await page.click("#vp-trigger-home");
    await page.until((s) => document.querySelector(s).hidden, {}, vp);
    assert.equal(await attr(page, "#vp-trigger-home", "aria-expanded"), "false");
    assert.equal(await page.eval(() => document.getElementById("vp-content-home").hidden), true);
  },

  "hover opens after the delay, switching is instant with data-motion, leaving closes": async ({ page, assert }) => {
    await page.hover("#vp-trigger-home");
    await wait(80);
    assert.equal(await isOpen(page, "vp-content-home"), false, "not before 200ms");
    await page.until(() => document.getElementById("vp-content-home").dataset.state === "open", { timeout: 1000 });
    await page.settle();
    await page.hover("#vp-trigger-components");
    assert.equal(await isOpen(page, "vp-content-components"), true, "instant while open");
    assert.equal(await attr(page, "#vp-content-components", "data-motion"), "from-end");
    assert.equal(await attr(page, "#vp-content-home", "data-motion"), "to-start");
    await page.settle();
    assert.equal(await page.eval(() => document.getElementById("vp-content-home").hidden), true, "old panel hidden after its exit");
    const c = await rect(page, "#vp-content-components");
    const v = await rect(page, "#vp-nav [data-slot='navigation-menu-viewport']");
    assert.near(v.width, c.width, 1, "viewport resized to the new panel");
    await page.hover("#vp-trigger-home");
    assert.equal(await attr(page, "#vp-content-home", "data-motion"), "from-start");
    assert.equal(await attr(page, "#vp-content-components", "data-motion"), "to-end");
    await page.mouse("mouseMoved", 1200, 880);
    await page.until(() => document.getElementById("vp-trigger-home").dataset.state === "closed", { timeout: 1000 });
  },

  "moving from the trigger into the panel keeps it open": async ({ page, assert }) => {
    await page.click("#vp-trigger-list");
    await page.until(() => document.getElementById("vp-content-list").dataset.state === "open");
    await page.settle();
    const c = await rect(page, "#vp-content-list");
    await page.mouse("mouseMoved", c.left + 20, c.top + 20);
    await wait(300);
    assert.equal(await isOpen(page, "vp-content-list"), true);
  },

  "viewport false: the panel opens under its own item with its own border": async ({ page, assert }) => {
    await page.click("#nv-trigger-components");
    await page.until(() => document.getElementById("nv-content-components").dataset.state === "open");
    await page.settle();
    const t = await rect(page, "#nv-trigger-components");
    const c = await rect(page, "#nv-content-components");
    assert.near(c.top, t.bottom + 6, 1);
    assert.near(c.left, t.left, 1);
    assert.equal(await style(page, "#nv-content-components", "border-top-width"), "1px");
    await page.press("Escape");
    await page.until(() => document.getElementById("nv-content-components").hidden);
    assert.equal(await focused(page), "#nv-trigger-components");
  },

  "keyboard: ← → Home End between items (links included)": async ({ page, assert }) => {
    await focusOn(page, "#vp-trigger-home");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#vp-trigger-components");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#vp-link-docs");
    await page.press("End");
    assert.equal(await focused(page), "#vp-trigger-icon");
    await page.press("Home");
    assert.equal(await focused(page), "#vp-trigger-home");
    await page.press("ArrowLeft");
    assert.equal(await focused(page), "#vp-trigger-home", "no wrap");
  },

  "keyboard: Enter opens, ↓ enters the panel, arrows move, Shift+Tab back, Tab from the last goes on, Escape closes": async ({ page, assert }) => {
    await focusOn(page, "#vp-trigger-home");
    await page.press("Enter");
    await page.until(() => document.getElementById("vp-content-home").dataset.state === "open");
    await page.settle();
    await page.press("ArrowDown");
    assert.equal(await page.eval(() => document.activeElement.getAttribute("href")), "#home");
    await page.press("ArrowDown");
    assert.equal(await page.eval(() => document.activeElement.getAttribute("href")), "#docs");
    await page.press("ArrowUp");
    await page.press("Shift+Tab");
    assert.equal(await focused(page), "#vp-trigger-home");
    await page.press("Tab");
    assert.equal(await page.eval(() => document.activeElement.getAttribute("href")), "#home", "Tab from the open trigger enters its panel");
    await page.press("End");
    await page.press("Tab");
    assert.equal(await focused(page), "#vp-trigger-components", "Tab from the last link moves to the next item");
    await page.until(() => document.getElementById("vp-trigger-home").dataset.state === "closed");
    await page.press("Enter");
    await page.until(() => document.getElementById("vp-content-components").dataset.state === "open");
    await page.press("ArrowDown");
    await page.press("Escape");
    await page.until(() => document.getElementById("vp-trigger-components").dataset.state === "closed");
    assert.equal(await focused(page), "#vp-trigger-components");
  },

  "focus leaving the menu and a pointerdown outside close it": async ({ page, assert }) => {
    await page.click("#vp-trigger-home");
    await page.until(() => document.getElementById("vp-content-home").dataset.state === "open");
    await page.eval(() => document.querySelector(".demo-theme-toggle, [data-castanet-theme-toggle]").focus());
    await page.until(() => document.getElementById("vp-trigger-home").dataset.state === "closed");
    await page.click("#vp-trigger-home");
    await page.until(() => document.getElementById("vp-content-home").dataset.state === "open");
    await page.click({ x: 1200, y: 880 });
    await page.until(() => document.getElementById("vp-trigger-home").dataset.state === "closed");
  },

  "clicking a panel link fires castanet:select and closes": async ({ page, assert }) => {
    await page.eval(() => {
      window.__sel = [];
      document.addEventListener("castanet:select", (e) => { window.__sel.push(e.detail.href); e.preventDefault(); });
    });
    await page.click("#vp-trigger-simple");
    await page.until(() => document.getElementById("vp-content-simple").dataset.state === "open");
    await page.settle();
    await page.click("#vp-content-simple a");
    assert.deepEqual(await page.eval(() => window.__sel), ["#"]);
    assert.equal(await isOpen(page, "vp-content-simple"), true, "cancelled select keeps it open");
  },

  "castanet:value-change reports the open item": async ({ page, assert }) => {
    await page.eval(() => {
      window.__v = [];
      document.getElementById("vp-nav").addEventListener("castanet:value-change", (e) => window.__v.push(e.detail.value));
    });
    // Element clicks (no pointer movement): a real pointer would hover-open first.
    await page.eval(() => document.getElementById("vp-trigger-home").click());
    await page.eval(() => document.getElementById("vp-trigger-list").click());
    await page.eval(() => document.getElementById("vp-trigger-list").click());
    assert.deepEqual(await page.eval(() => window.__v), ["home", "list", ""]);
  },

  "indicator follows the open trigger; disabled trigger does nothing": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("ind-indicator").hidden), true);
    await page.click("#ind-trigger-company");
    await page.until(() => document.getElementById("ind-indicator").dataset.state === "visible");
    await page.settle();
    const t = await rect(page, "#ind-trigger-company");
    const i = await rect(page, "#ind-indicator");
    assert.near(i.left, t.left, 1);
    assert.near(i.width, t.width, 1);
    assert.near(i.top, (await rect(page, "#ind-nav")).bottom, 1);
    await page.eval(() => document.getElementById("ind-trigger-disabled").click());
    assert.equal(await attr(page, "#ind-trigger-disabled", "data-state"), "closed");
    await page.press("Escape");
    await page.until(() => document.getElementById("ind-indicator").hidden);
  },

  "links: trigger style matches a trigger; active link has aria-current and the accent": async ({ page, assert }) => {
    const docs = await rect(page, "#vp-link-docs");
    const trig = await rect(page, "#vp-trigger-home");
    assert.equal(docs.height, 36);
    assert.near(docs.top, trig.top, 0.5);
    assert.equal(await style(page, "#vp-link-docs", "padding-left"), "16px");
    assert.equal(await style(page, "#vp-link-docs", "font-weight"), "500");
    assert.equal(await attr(page, "#ind-link-pricing", "aria-current"), "page");
    assert.notEqual(await style(page, "#ind-link-pricing", "background-color"), await style(page, "#vp-link-docs", "background-color"));
  },

  "Castanet.init is idempotent": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(); Castanet.init(document.body); });
    await page.click("#vp-trigger-home");
    await page.until(() => document.getElementById("vp-content-home").dataset.state === "open");
    await page.settle();
    assert.equal(await isOpen(page, "vp-content-home"), true, "one click still opens (no double toggle)");
  },
};
