// Toggle Group: single/multiple selection, ARIA per type, roving focus, joined look, spacing,
// disabled, form values, events.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);
const states = (page, prefix) =>
  page.eval((p) => ["bold", "italic", "strikethrough"].map((v) => document.getElementById(`${p}-${v}`).dataset.state), prefix);

export default {
  "spacing survives a CSP that strips inline styles (re-applied from data-spacing)": async ({ page, assert }) => {
    const gap = await page.eval(() => {
      const src = document.getElementById("tg-spacing");
      const box = document.createElement("div");
      box.innerHTML = src.outerHTML.replace(/ id="[^"]*"/g, "");
      const g = box.firstElementChild;
      g.removeAttribute("style");
      document.body.append(box);
      Castanet.init(box);
      return [getComputedStyle(g).columnGap, getComputedStyle(src).columnGap];
    });
    assert.equal(gap[0], "8px");
    assert.equal(gap[0], gap[1]);
  },

  "markup: group role, single items are radios, multiple items use aria-pressed": async ({ page, assert }) => {
    assert.equal(await attr(page, "#tg-single", "role"), "group");
    assert.equal(await attr(page, "#tg-single-bold", "role"), "radio");
    assert.equal(await attr(page, "#tg-single-italic", "aria-checked"), "true");
    assert.equal(await attr(page, "#tg-multiple-bold", "role"), null);
    assert.equal(await attr(page, "#tg-multiple-bold", "aria-pressed"), "true");
    assert.equal(await attr(page, "#tg-multiple-strikethrough", "aria-pressed"), "false");
  },

  "single: clicking selects one, clicking it again clears; value-change fires": async ({ page, assert }) => {
    await page.eval(() => {
      window.__v = [];
      document.getElementById("tg-single").addEventListener("castanet:value-change", (e) => window.__v.push(e.detail.value));
    });
    await page.click("#tg-single-bold");
    assert.deepEqual(await states(page, "tg-single"), ["on", "off", "off"]);
    assert.equal(await attr(page, "#tg-single-italic", "aria-checked"), "false");
    await page.click("#tg-single-bold");
    assert.deepEqual(await states(page, "tg-single"), ["off", "off", "off"]);
    assert.deepEqual(await page.eval(() => window.__v), ["bold", ""]);
  },

  "multiple: items toggle independently": async ({ page, assert }) => {
    await page.eval(() => {
      window.__v = null;
      document.getElementById("tg-multiple").addEventListener("castanet:value-change", (e) => (window.__v = e.detail.value));
    });
    await page.click("#tg-multiple-strikethrough");
    await page.click("#tg-multiple-bold");
    assert.deepEqual(await states(page, "tg-multiple"), ["off", "on", "on"]);
    assert.deepEqual(await page.eval(() => window.__v), ["italic", "strikethrough"]);
  },

  "roving focus: one tab stop (the pressed item), arrows wrap, Home/End": async ({ page, assert }) => {
    const tabs = await page.eval(() => [...document.querySelectorAll("#tg-single [data-slot=toggle-group-item]")].map((b) => b.tabIndex));
    assert.deepEqual(tabs, [-1, 0, -1], "the pressed item is the tab stop");
    await focusOn(page, "#tg-single-italic");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#tg-single-strikethrough");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#tg-single-bold", "wraps");
    await page.press("ArrowLeft");
    assert.equal(await focused(page), "#tg-single-strikethrough");
    await page.press("ArrowUp");
    assert.equal(await focused(page), "#tg-single-italic", "both axes without orientation");
    await page.press("Home");
    assert.equal(await focused(page), "#tg-single-bold");
    await page.press("End");
    assert.equal(await focused(page), "#tg-single-strikethrough");
    assert.equal(await attr(page, "#tg-single-strikethrough", "tabindex"), "0");
    await page.press(" ");
    assert.equal(await attr(page, "#tg-single-strikethrough", "data-state"), "on", "Space selects");
  },

  "vertical orientation uses only up/down": async ({ page, assert }) => {
    await focusOn(page, "#tg-vertical-bold");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#tg-vertical-bold");
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#tg-vertical-italic");
  },

  "disabled items are skipped and do not toggle": async ({ page, assert }) => {
    await focusOn(page, "#tg-one-disabled-a");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#tg-one-disabled-c");
    await page.click("#tg-disabled-italic");
    assert.equal(await attr(page, "#tg-disabled-italic", "data-state"), "off");
  },

  "look: joined outline items share borders and outer corners only; spacing separates them": async ({ page, assert }) => {
    const a = await rect(page, "#tg-outline-bold");
    const b = await rect(page, "#tg-outline-italic");
    assert.near(b.left, a.right, 0.5, "no gap at spacing 0");
    assert.equal(await style(page, "#tg-outline-italic", "border-left-width"), "0px");
    assert.equal(await style(page, "#tg-outline-bold", "border-left-width"), "1px");
    assert.equal(await style(page, "#tg-outline-italic", "border-top-left-radius"), "0px");
    assert.notEqual(await style(page, "#tg-outline-bold", "border-top-left-radius"), "0px");
    assert.notEqual(await style(page, "#tg-outline-strikethrough", "border-top-right-radius"), "0px");
    const s1 = await rect(page, "#tg-spacing-bold");
    const s2 = await rect(page, "#tg-spacing-italic");
    assert.near(s2.left - s1.right, 8, 0.5, "spacing 2 = 0.5rem");
    assert.equal(await style(page, "#tg-spacing-italic", "border-left-width"), "1px");
    assert.equal(await style(page, "#tg-spacing-bold", "height"), "32px", "size sm");
  },

  "pressed item shows the accent background": async ({ page, assert }) => {
    const on = await style(page, "#tg-single-italic", "background-color");
    const off = await style(page, "#tg-single-bold", "background-color");
    assert.notEqual(on, off);
  },

  "form: the pressed item posts the group name": async ({ page, assert }) => {
    const data = () => page.eval(() => [...new FormData(document.getElementById("tg-form")).entries()]);
    assert.deepEqual(await data(), [["view", "list"]]);
    await page.click("#tg-view-grid");
    assert.deepEqual(await data(), [["view", "grid"]]);
  },
};
