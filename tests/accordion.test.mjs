// Accordion: ARIA (heading > button, region), single/multiple, collapsible, locked open item,
// keyboard (APG), open/close animation, find-in-page, disabled item, events.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const st = (page, prefix) => page.eval((p) => [1, 2, 3].map((n) => document.getElementById(`${p}-${n}`).dataset.state), prefix);
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);

export default {
  "markup: h3 > button with aria-expanded/controls, region labelled by the trigger": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("acc-demo-1-trigger").parentElement.tagName), "H3");
    assert.equal(await attr(page, "#acc-demo-1-trigger", "aria-expanded"), "true");
    assert.equal(await attr(page, "#acc-demo-1-trigger", "aria-controls"), "acc-demo-1-content");
    assert.equal(await attr(page, "#acc-demo-1-content", "role"), "region");
    assert.equal(await attr(page, "#acc-demo-1-content", "aria-labelledby"), "acc-demo-1-trigger");
    assert.equal(await attr(page, "#acc-demo-2-content", "hidden"), "until-found");
    assert.equal(await attr(page, "#acc-demo-2", "data-orientation"), "vertical");
  },

  "look: items separated by a bottom border except the last; chevron rotates when open": async ({ page, assert }) => {
    assert.equal(await style(page, "#acc-demo-1", "border-bottom-width"), "1px");
    assert.equal(await style(page, "#acc-demo-3", "border-bottom-width"), "0px");
    const open = await style(page, "#acc-demo-1-trigger > svg", "rotate");
    const closed = await style(page, "#acc-demo-2-trigger > svg", "rotate");
    assert.equal(open, "180deg");
    assert.equal(closed, "none");
    assert.equal(await style(page, "#acc-demo-1-trigger", "font-weight"), "500");
  },

  "single collapsible: opening one closes the other; clicking the open one closes it": async ({ page, assert }) => {
    await page.eval(() => {
      window.__v = [];
      document.getElementById("acc-demo").addEventListener("castanet:value-change", (e) => window.__v.push(e.detail.value));
    });
    await page.click("#acc-demo-2-trigger");
    assert.deepEqual(await st(page, "acc-demo"), ["closed", "open", "closed"]);
    await page.settle();
    await page.until(() => document.getElementById("acc-demo-1-content").getAttribute("hidden") === "until-found");
    await page.click("#acc-demo-2-trigger");
    assert.deepEqual(await st(page, "acc-demo"), ["closed", "closed", "closed"]);
    assert.deepEqual(await page.eval(() => window.__v), ["item-2", ""]);
  },

  "open animates the height from 0 to the content height (accordion-down)": async ({ page, assert }) => {
    await page.click("#acc-demo-3-trigger");
    const anim = await page.eval(() => document.getElementById("acc-demo-3-content").getAnimations().map((a) => a.animationName));
    assert.deepEqual(anim, ["accordion-down"]);
    await page.settle();
    const h = await rect(page, "#acc-demo-3-content");
    const want = await page.eval(() => parseFloat(document.getElementById("acc-demo-3-content").style.getPropertyValue("--radix-accordion-content-height")));
    assert.near(h.height, want, 1);
    await page.click("#acc-demo-3-trigger");
    const out = await page.eval(() => document.getElementById("acc-demo-3-content").getAnimations().map((a) => a.animationName));
    assert.deepEqual(out, ["accordion-up"]);
    await page.until(() => document.getElementById("acc-demo-3-content").getBoundingClientRect().height === 0);
  },

  "closing a server-rendered open item animates from its full height": async ({ page, assert }) => {
    const full = (await rect(page, "#acc-demo-1-content")).height;
    assert.ok(full > 20, "item 1 starts open");
    await page.eval(() => document.getElementById("acc-demo-1-trigger").click());
    const from = await page.eval(() => parseFloat(document.getElementById("acc-demo-1-content").style.getPropertyValue("--radix-accordion-content-height")));
    assert.near(from, full, 1, "accordion-up starts at the open height, not 0");
    const mid = await page.eval(() => new Promise((r) => setTimeout(() => r(document.getElementById("acc-demo-1-content").getBoundingClientRect().height), 60)));
    assert.ok(mid > 1 && mid < full, `mid-animation height ${mid} between 0 and ${full}`);
    await page.until(() => document.getElementById("acc-demo-1-content").getAttribute("hidden") === "until-found");
  },

  "server-rendered open item does not animate on load": async ({ page, assert }) => {
    assert.equal(await style(page, "#acc-demo-1-content", "animation-name"), "none");
  },

  "single not collapsible: the open item's trigger is aria-disabled and stays open": async ({ page, assert }) => {
    assert.equal(await attr(page, "#acc-strict-1-trigger", "aria-disabled"), "true");
    await page.click("#acc-strict-1-trigger");
    assert.deepEqual(await st(page, "acc-strict"), ["open", "closed", "closed"]);
    await page.click("#acc-strict-2-trigger");
    assert.deepEqual(await st(page, "acc-strict"), ["closed", "open", "closed"]);
    assert.equal(await attr(page, "#acc-strict-1-trigger", "aria-disabled"), null);
    assert.equal(await attr(page, "#acc-strict-2-trigger", "aria-disabled"), "true");
  },

  "multiple: items open independently": async ({ page, assert }) => {
    await page.click("#acc-multiple-1-trigger");
    await page.click("#acc-multiple-3-trigger");
    assert.deepEqual(await st(page, "acc-multiple"), ["open", "closed", "open"]);
    await page.click("#acc-multiple-1-trigger");
    assert.deepEqual(await st(page, "acc-multiple"), ["closed", "closed", "open"]);
  },

  "keyboard: arrows move between triggers with wrapping, Home/End, Enter/Space toggle": async ({ page, assert }) => {
    await focusOn(page, "#acc-multiple-1-trigger");
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#acc-multiple-2-trigger");
    await page.press("End");
    assert.equal(await focused(page), "#acc-multiple-3-trigger");
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#acc-multiple-1-trigger", "wraps");
    await page.press("ArrowUp");
    assert.equal(await focused(page), "#acc-multiple-3-trigger");
    await page.press("Home");
    assert.equal(await focused(page), "#acc-multiple-1-trigger");
    await page.press("Enter");
    assert.equal(await attr(page, "#acc-multiple-1", "data-state"), "open");
    await page.press(" ");
    assert.equal(await attr(page, "#acc-multiple-1", "data-state"), "closed");
  },

  "disabled item: skipped by arrows, does not open": async ({ page, assert }) => {
    await focusOn(page, "#acc-disabled-1-trigger");
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#acc-disabled-3-trigger");
    await page.click("#acc-disabled-2-trigger");
    assert.equal(await attr(page, "#acc-disabled-2", "data-state"), "closed");
  },

  "find-in-page (beforematch) opens the item": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("acc-demo-2-content").dispatchEvent(new Event("beforematch")));
    assert.deepEqual(await st(page, "acc-demo"), ["closed", "open", "closed"]);
  },
};
