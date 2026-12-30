// Tabs: ARIA wiring (tablist/tab/tabpanel, ids), pointer and keyboard (APG: arrows with wrap,
// Home/End, disabled skipped, automatic vs manual activation), default value, vertical,
// the line variant indicator, events and idempotent init.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);
const panelShown = (page, sel) => page.eval((s) => !document.querySelector(s).hidden && getComputedStyle(document.querySelector(s)).display !== "none", sel);

export default {
  "ARIA: roles, aria-selected, aria-controls / aria-labelledby, roving tabindex": async ({ page, assert }) => {
    const a = await page.eval(() => {
      const root = document.getElementById("tabs-account");
      const list = root.querySelector('[role="tablist"]');
      const tabs = [...root.querySelectorAll('[role="tab"]')];
      const panels = [...root.querySelectorAll('[role="tabpanel"]')];
      return {
        orientation: list.getAttribute("aria-orientation"),
        selected: tabs.map((t) => t.getAttribute("aria-selected")),
        tabindex: tabs.map((t) => t.tabIndex),
        controls: tabs.map((t) => t.getAttribute("aria-controls")),
        panelIds: panels.map((p) => p.id),
        labelled: panels.map((p) => p.getAttribute("aria-labelledby")),
        tabIds: tabs.map((t) => t.id),
        hidden: panels.map((p) => p.hidden),
        states: tabs.map((t) => t.dataset.state),
      };
    });
    assert.equal(a.orientation, "horizontal");
    assert.deepEqual(a.selected, ["true", "false"]);
    assert.deepEqual(a.tabindex, [0, -1]);
    assert.deepEqual(a.controls, a.panelIds);
    assert.deepEqual(a.labelled, a.tabIds);
    assert.deepEqual(a.hidden, [false, true]);
    assert.deepEqual(a.states, ["active", "inactive"]);
  },

  "click activates a tab and shows its panel; castanet:value-change fires": async ({ page, assert }) => {
    await page.eval(() => {
      window.__changes = [];
      document.getElementById("tabs-account").addEventListener("castanet:value-change", (e) => window.__changes.push(e.detail.value));
    });
    await page.click("#tab-password");
    assert.equal(await attr(page, "#tab-password", "data-state"), "active");
    assert.equal(await attr(page, "#tab-password", "aria-selected"), "true");
    assert.equal(await attr(page, "#tab-account", "data-state"), "inactive");
    assert.equal(await panelShown(page, "#panel-password"), true);
    assert.equal(await panelShown(page, "#panel-account"), false);
    assert.deepEqual(await page.eval(() => window.__changes), ["password"]);
    await page.click("#tab-password");
    assert.deepEqual(await page.eval(() => window.__changes), ["password"], "no event when nothing changed");
  },

  "keyboard (automatic): arrows move and activate with wrap; Home/End; disabled skipped": async ({ page, assert }) => {
    await focusOn(page, "#tabs-variant-default [data-value='overview']");
    const active = () => page.eval(() => document.querySelector("#tabs-variant-default [data-state='active'][role='tab']").dataset.value);
    await page.press("ArrowRight");
    assert.equal(await active(), "analytics");
    assert.equal(await page.eval(() => document.activeElement.dataset.value), "analytics");
    await page.press("ArrowRight");
    assert.equal(await active(), "reports");
    await page.press("ArrowRight");
    assert.equal(await active(), "overview", "wraps and skips the disabled Settings tab");
    await page.press("ArrowLeft");
    assert.equal(await active(), "reports", "wraps backwards past the disabled tab");
    await page.press("Home");
    assert.equal(await active(), "overview");
    await page.press("End");
    assert.equal(await active(), "reports");
    await page.press("ArrowDown");
    assert.equal(await active(), "reports", "the other axis does nothing in a horizontal list");
  },

  "Tab moves from the active tab into its panel": async ({ page, assert }) => {
    await focusOn(page, "#tab-account");
    await page.press("Tab");
    assert.equal(await focused(page), "#panel-account");
  },

  "keyboard (manual): arrows only move focus; Enter / Space activate": async ({ page, assert }) => {
    await focusOn(page, "#tab-manual-one");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#tab-manual-two");
    assert.equal(await attr(page, "#tab-manual-two", "data-state"), "inactive");
    assert.equal(await attr(page, "#tab-manual-one", "data-state"), "active");
    await page.press("Enter");
    assert.equal(await attr(page, "#tab-manual-two", "data-state"), "active");
    await page.press("ArrowRight");
    await page.press(" ");
    assert.equal(await page.eval(() => document.querySelector("#tabs-manual [data-value='three']").dataset.state), "active");
  },

  "vertical: ↑/↓ navigate, aria-orientation vertical, list beside the panel": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.querySelector("#tabs-vertical [role='tablist']").getAttribute("aria-orientation")), "vertical");
    await focusOn(page, "#tab-general");
    await page.press("ArrowDown");
    assert.equal(await attr(page, "#tab-security", "data-state"), "active");
    await page.press("ArrowUp");
    await page.press("ArrowUp");
    assert.equal(await attr(page, "#tab-billing", "data-state"), "active", "wraps");
    await page.press("ArrowRight");
    assert.equal(await attr(page, "#tab-billing", "data-state"), "active", "← → do nothing when vertical");
    const list = await rect(page, "#tabs-vertical [role='tablist']");
    const panel = await rect(page, "#tabs-vertical [role='tabpanel']:not([hidden])");
    assert.ok(panel.left >= list.right, "panel to the right of the list");
    assert.equal(await style(page, "#tabs-vertical", "flex-direction"), "row");
    assert.equal(await style(page, "#tabs-account", "flex-direction"), "column");
  },

  "default value on the root is activated by the script": async ({ page, assert }) => {
    assert.equal(await attr(page, "#tab-beta", "data-state"), "active");
    assert.equal(await attr(page, "#tab-beta", "tabindex"), "0");
    assert.equal(await panelShown(page, "#panel-beta"), true);
  },

  "styles: default list is a 36px muted pill; active trigger gets background + shadow": async ({ page, assert }) => {
    const list = await rect(page, "#tabs-variant-default [role='tablist']");
    assert.equal(list.height, 36);
    assert.notEqual(await style(page, "#tabs-variant-default [role='tablist']", "background-color"), "rgba(0, 0, 0, 0)");
    const active = "#tabs-variant-default [data-state='active']";
    const inactive = "#tabs-variant-default [data-value='analytics']";
    assert.notEqual(await style(page, active, "box-shadow"), "none");
    assert.notEqual(await style(page, active, "background-color"), await style(page, inactive, "background-color"));
    assert.equal(await style(page, "#tabs-variant-default [data-value='settings']", "opacity"), "0.5");
  },

  "line variant: transparent list, underline (after) on the active trigger only": async ({ page, assert }) => {
    const list = "#tabs-variant-line [role='tablist']";
    assert.equal(await style(page, list, "background-color"), "rgba(0, 0, 0, 0)");
    const a = "#tabs-variant-line [data-state='active']";
    const i = "#tabs-variant-line [data-value='analytics']";
    assert.equal(await style(page, a, "opacity", "::after"), "1");
    assert.equal(await style(page, i, "opacity", "::after"), "0");
    assert.equal(await style(page, a, "height", "::after"), "2px");
    const shadow = await style(page, a, "box-shadow");
    assert.ok(shadow === "none" || shadow.replace(/rgba\(0, 0, 0, 0\)|oklab\(0 0 0 \/ 0\)|0px/g, "").replace(/[ ,]/g, "") === "", `no visible shadow: ${shadow}`);
  },

  "focus ring on keyboard focus": async ({ page, assert }) => {
    await focusOn(page, "#panel-account");
    await page.press("Shift+Tab");
    assert.equal(await focused(page), "#tab-account");
    const ring = await style(page, "#tab-account", "box-shadow");
    assert.ok(/3px/.test(ring), ring);
  },

  "Castanet.init is idempotent": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(); Castanet.init(document.body); });
    await focusOn(page, "#tab-account");
    await page.press("ArrowRight");
    assert.equal(await attr(page, "#tab-password", "data-state"), "active", "one step, not two");
    assert.equal(await page.eval(() => document.querySelectorAll("#tabs-account [aria-controls]").length), 2);
  },

  "link tabs: nav of links with the tabs look; aria-current; Tab moves between links; the script leaves them alone": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const nav = document.getElementById("tabs-links");
      const list = nav.querySelector('[data-slot="tabs-list"]');
      const links = [...nav.querySelectorAll('[data-slot="tabs-trigger"]')];
      return {
        tag: nav.tagName,
        label: nav.getAttribute("aria-label"),
        listRole: list.getAttribute("role"),
        tags: links.map((a) => a.tagName),
        roles: links.map((a) => a.getAttribute("role")),
        current: links.map((a) => a.getAttribute("aria-current")),
        hrefs: links.map((a) => a.getAttribute("href")),
        tabindex: links.map((a) => a.getAttribute("tabindex")),
      };
    });
    assert.equal(m.tag, "NAV");
    assert.equal(m.label, "Views");
    assert.equal(m.listRole, null);
    assert.deepEqual(m.tags, ["A", "A", "A", "A"]);
    assert.deepEqual(m.roles, [null, null, null, null]);
    assert.deepEqual(m.current, ["page", null, null, null]);
    assert.deepEqual(m.hrefs, ["#overview", "#activity", "#settings", null]);
    assert.deepEqual(m.tabindex, [null, null, null, null], "the script set no roving tabindex");
    // Same look as button tabs: the list is the muted 36px strip, the active link is raised.
    assert.near((await rect(page, "#tabs-links [data-slot=tabs-list]")).height, 36, 0.5);
    assert.notEqual(await style(page, "#link-overview", "background-color"), await style(page, "#link-activity", "background-color"));
    assert.equal(await style(page, "#link-billing", "opacity"), "0.5");
    assert.equal(await style(page, "#link-billing", "pointer-events"), "none");
    // Ordinary Tab stops (arrows don't rove), with the kit focus ring.
    await focusOn(page, "#link-overview");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#link-overview");
    await page.press("Tab");
    assert.equal(await focused(page), "#link-activity");
    await page.settle();
    const ring = await style(page, "#link-activity", "box-shadow");
    assert.ok(/3px/.test(ring), `focus ring: ${ring}`);
    // A click follows the link (here a hash) without the tabs script intervening.
    await page.click("#link-settings");
    await page.until(() => location.hash === "#settings");
  },
};
