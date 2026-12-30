// Sidebar: structure and widths, trigger / rail / Ctrl+B toggling (offcanvas and icon), state
// attributes, tooltips while collapsed, variants (floating, inset, right), menu parts, and the
// mobile sheet (focus trap, Esc, backdrop) below 768px.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const container = (p) => `#${p}-sidebar`;
const outer = (p) => `#${p}-provider > [data-slot=sidebar]`;
const settle = (page) => page.settle();
const mobile = async (page) => {
  await page.send("Emulation.setDeviceMetricsOverride", { width: 760, height: 800, deviceScaleFactor: 1, mobile: false });
  await page.until(() => matchMedia("(width < 48rem)").matches);
};

export default {
  "structure: wrapper, sidebar, gap, container, inner; 16rem wide; inset fills the rest": async ({ page, assert }) => {
    assert.equal(await attr(page, "#sb-demo-provider", "data-slot"), "sidebar-wrapper");
    assert.equal(await attr(page, outer("sb-demo"), "data-state"), "expanded");
    assert.equal(await attr(page, outer("sb-demo"), "data-collapsible"), "");
    const c = await rect(page, container("sb-demo"));
    const f = await rect(page, "#sb-demo-frame");
    assert.near(c.width, 256, 0.5);
    assert.near(c.left, f.left + 1, 0.5);
    assert.near(c.height, f.height - 2, 0.5, "full frame height");
    const inset = await rect(page, "#sb-demo-provider > [data-slot=sidebar-inset]");
    assert.near(inset.left, c.right, 0.5);
    assert.equal(await style(page, container("sb-demo"), "border-right-width"), "1px");
    assert.equal(await attr(page, "#sb-demo-trigger", "aria-expanded"), "true");
    assert.equal(await attr(page, "#sb-demo-trigger", "aria-controls"), "sb-demo-sidebar");
    assert.near((await rect(page, "#sb-demo-trigger")).width, 28, 0.5, "trigger size-7");
  },

  "menu parts: 32px buttons, active item, badge, sub menu, group label": async ({ page, assert }) => {
    assert.near((await rect(page, "#sb-demo-house")).height, 32, 0.5);
    assert.equal(await attr(page, "#sb-demo-inbox", "data-active"), "true");
    assert.equal(await attr(page, "#sb-demo-inbox", "aria-current"), "page");
    assert.notEqual(await style(page, "#sb-demo-inbox", "background-color"), await style(page, "#sb-demo-house", "background-color"));
    assert.equal(await style(page, "#sb-demo-inbox", "font-weight"), "500");
    const badge = await rect(page, "#sb-demo-inbox + [data-slot=sidebar-menu-badge]");
    const btn = await rect(page, "#sb-demo-inbox");
    assert.near(badge.top, btn.top + 6, 0.5, "badge top-1.5 for size default");
    assert.near((await rect(page, "#sb-demo-team")).height, 48, 0.5, "size lg");
    assert.equal(await page.eval(() => document.querySelector("#sb-demo-provider [data-slot=sidebar-menu-sub-button]").tagName), "A");
    assert.near((await rect(page, "#sb-demo-provider [data-slot=sidebar-group-label]")).height, 32, 0.5);
  },

  "trigger collapses offcanvas (slides out, gap to 0) and writes nothing visible; again expands": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      const w = document.getElementById("sb-demo-provider");
      w.addEventListener("castanet:open", () => window.__ev.push("open"));
      w.addEventListener("castanet:close", () => window.__ev.push("close"));
    });
    await page.click("#sb-demo-trigger");
    assert.equal(await attr(page, outer("sb-demo"), "data-state"), "collapsed");
    assert.equal(await attr(page, outer("sb-demo"), "data-collapsible"), "offcanvas");
    assert.equal(await attr(page, "#sb-demo-provider", "data-state"), "collapsed");
    assert.equal(await attr(page, "#sb-demo-trigger", "aria-expanded"), "false");
    await settle(page);
    await page.until(() => document.getElementById("sb-demo-sidebar").getBoundingClientRect().right <= document.getElementById("sb-demo-frame").getBoundingClientRect().left + 1);
    const inset = await rect(page, "#sb-demo-provider > [data-slot=sidebar-inset]");
    const f = await rect(page, "#sb-demo-frame");
    assert.near(inset.left, f.left + 1, 0.5);
    await page.click("#sb-demo-trigger");
    assert.equal(await attr(page, outer("sb-demo"), "data-state"), "expanded");
    assert.deepEqual(await page.eval(() => window.__ev), ["close", "open"]);
  },

  "Ctrl+B toggles providers with the shortcut only; the rail toggles": async ({ page, assert }) => {
    await page.press("Control+b");
    assert.equal(await attr(page, outer("sb-demo"), "data-state"), "collapsed");
    assert.equal(await attr(page, outer("sb-floating"), "data-state"), "expanded", "shortcut off there");
    await page.press("Meta+b");
    assert.equal(await attr(page, outer("sb-demo"), "data-state"), "expanded");
    await page.eval(() => document.getElementById("sb-floating-rail").click());
    assert.equal(await attr(page, outer("sb-floating"), "data-state"), "collapsed");
    assert.equal(await attr(page, outer("sb-floating"), "data-collapsible"), "icon");
  },

  "icon mode: 3rem column, labels hidden, 32px square buttons, tooltip on hover": async ({ page, assert }) => {
    assert.equal(await attr(page, outer("sb-icon"), "data-collapsible"), "icon");
    assert.near((await rect(page, container("sb-icon"))).width, 48, 0.5);
    const b = await rect(page, "#sb-icon-house");
    assert.near(b.width, 32, 0.5);
    assert.near(b.height, 32, 0.5);
    assert.equal(await style(page, "#sb-icon-provider [data-slot=sidebar-group-label]", "opacity"), "0");
    await page.hover("#sb-icon-calendar");
    await page.until(() => !!document.querySelector(".cn-sidebar-tooltip:popover-open"));
    await settle(page);
    const tip = await page.eval(() => {
      const t = document.querySelector(".cn-sidebar-tooltip");
      const r = t.getBoundingClientRect();
      return { text: t.textContent, left: r.left, mid: r.top + r.height / 2, side: t.dataset.side, state: t.dataset.state };
    });
    assert.equal(tip.text, "Calendar");
    assert.equal(tip.side, "right");
    assert.near(tip.left, b.right, 1);
    const c = await rect(page, "#sb-icon-calendar");
    assert.near(tip.mid, c.top + c.height / 2, 1);
    assert.equal(await attr(page, "#sb-icon-calendar", "aria-describedby") !== null, true);
    await page.hover("h1");
    await page.until(() => !document.querySelector(".cn-sidebar-tooltip:popover-open"));
  },

  "no tooltip while expanded": async ({ page, assert }) => {
    await page.hover("#sb-demo-calendar");
    await page.settle();
    assert.equal(await page.eval(() => !!document.querySelector(".cn-sidebar-tooltip:popover-open")), false);
  },

  "expanding the icon sidebar restores the full width": async ({ page, assert }) => {
    await page.click("#sb-icon-trigger");
    assert.equal(await attr(page, outer("sb-icon"), "data-collapsible"), "");
    await page.until(() => Math.abs(document.getElementById("sb-icon-sidebar").getBoundingClientRect().width - 256) < 1);
  },

  "floating and inset: padded container; floating inner has a border and rounding; inset main is a card": async ({ page, assert }) => {
    assert.equal(await style(page, container("sb-floating"), "padding-top"), "8px");
    assert.equal(await style(page, "#sb-floating-sidebar > [data-slot=sidebar-inner]", "border-top-width"), "1px");
    assert.notEqual(await style(page, "#sb-floating-sidebar > [data-slot=sidebar-inner]", "border-top-left-radius"), "0px");
    assert.equal(await style(page, container("sb-floating"), "border-right-width"), "0px");
    const main = "#sb-inset-provider > [data-slot=sidebar-inset]";
    assert.equal(await style(page, main, "margin-top"), "8px");
    assert.equal(await style(page, main, "margin-left"), "0px");
    assert.notEqual(await style(page, main, "border-top-left-radius"), "0px");
    assert.notEqual(await style(page, "#sb-inset-provider", "background-color"), "rgba(0, 0, 0, 0)", "wrapper bg-sidebar");
  },

  "right side: container on the right with a left border": async ({ page, assert }) => {
    const c = await rect(page, container("sb-right"));
    const f = await rect(page, "#sb-right-frame");
    assert.near(c.right, f.right - 1, 0.5);
    assert.equal(await style(page, container("sb-right"), "border-left-width"), "1px");
    const inset = await rect(page, "#sb-right-provider > [data-slot=sidebar-inset]");
    assert.near(inset.right, c.left, 0.5);
  },

  "collapsible submenu and show-on-hover action": async ({ page, assert }) => {
    assert.equal(await attr(page, "#sb-demo-docs", "aria-expanded"), "true");
    await page.eval(() => document.getElementById("sb-demo-docs").scrollIntoView());
    await page.click("#sb-demo-docs");
    assert.equal(await attr(page, "#sb-demo-docs-sub", "data-state"), "closed");
    assert.equal(await style(page, "#sb-demo-project-0-action", "opacity"), "0");
    await page.hover("#sb-demo-provider [data-slot=sidebar-menu-item]:has(#sb-demo-project-0-action) > a");
    assert.equal(await style(page, "#sb-demo-project-0-action", "opacity"), "1");
  },

  "static (collapsible none) column, input, outline buttons, skeleton": async ({ page, assert }) => {
    assert.near((await rect(page, "#sb-static")).width, 256, 0.5);
    assert.near((await rect(page, "#sb-static [data-slot=sidebar-input]")).height, 32, 0.5);
    assert.notEqual(await style(page, "[data-demo=outline-default]", "box-shadow"), "none");
    assert.near((await rect(page, "[data-demo=default-sm]")).height, 28, 0.5);
    assert.near((await rect(page, "[data-demo=default-lg]")).height, 48, 0.5);
    assert.equal(await style(page, "#sb-static [data-sidebar=menu-skeleton-text]", "animation-name"), "pulse");
  },

  "mobile: the trigger opens a sheet (dialog, focus inside, trapped); Esc closes and refocuses": async ({ page, assert }) => {
    await mobile(page);
    assert.equal(await style(page, outer("sb-demo"), "display"), "none", "hidden on mobile until opened");
    await page.eval(() => document.getElementById("sb-demo-trigger").focus());
    await page.press("Enter");
    await page.until(() => document.getElementById("sb-demo-sidebar").dataset.state === "open");
    await settle(page);
    assert.equal(await attr(page, container("sb-demo"), "role"), "dialog");
    assert.equal(await attr(page, container("sb-demo"), "aria-modal"), "true");
    assert.equal(await attr(page, "#sb-demo-trigger", "aria-expanded"), "true");
    const c = await rect(page, container("sb-demo"));
    assert.near(c.width, 288, 0.5, "18rem");
    assert.ok(await page.eval(() => document.getElementById("sb-demo-sidebar").contains(document.activeElement)), "focus moved in");
    for (let i = 0; i < 40; i++) await page.press("Tab");
    assert.ok(await page.eval(() => document.getElementById("sb-demo-sidebar").contains(document.activeElement)), "focus trapped");
    await page.press("Escape");
    await page.until(() => !document.querySelector("#sb-demo-provider > [data-slot=sidebar]").hasAttribute("data-mobile-state"));
    assert.equal(await focused(page), "#sb-demo-trigger");
    assert.equal(await attr(page, container("sb-demo"), "role"), null);
  },

  "mobile: a click on the backdrop closes; a collapsed icon sidebar opens full width": async ({ page, assert }) => {
    await mobile(page);
    await page.click("#sb-icon-trigger");
    await page.until(() => document.getElementById("sb-icon-sidebar").dataset.state === "open");
    await settle(page);
    assert.equal(await attr(page, outer("sb-icon"), "data-collapsible"), "", "shown expanded");
    assert.near((await rect(page, container("sb-icon"))).width, 288, 0.5);
    await page.eval(() => document.getElementById("sb-icon-frame").scrollIntoView({ block: "center" }));
    const f = await rect(page, "#sb-icon-frame");
    assert.equal(await page.eval((x, y) => document.elementFromPoint(x, y).getAttribute("data-slot"), f.right - 20, f.top + 200), "sidebar", "the backdrop");
    await page.click({ x: f.right - 20, y: f.top + 200 });
    await page.until(() => !document.querySelector("#sb-icon-provider > [data-slot=sidebar]").hasAttribute("data-mobile-state"));
    assert.equal(await attr(page, outer("sb-icon"), "data-collapsible"), "icon", "desktop state restored");
  },
};
