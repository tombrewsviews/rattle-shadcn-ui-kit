// Bubble: markup, every variant's colours, alignment, max width, interactive content (hover,
// keyboard focus ring), reactions placement.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const color = (page, v, prop = "backgroundColor") =>
  page.eval((val, p) => {
    const d = document.createElement("i");
    d.style[p] = val;
    document.body.append(d);
    const c = getComputedStyle(d)[p];
    d.remove();
    return c;
  }, v, prop);

const VARIANTS = ["default", "secondary", "muted", "tinted", "outline", "ghost", "destructive"];

export default {
  "markup: data-slot, data-variant, data-align, group classes": async ({ page, assert }) => {
    assert.equal(await attr(page, "#bubble-default", "data-slot"), "bubble");
    assert.equal(await attr(page, "#bubble-default", "data-variant"), "default");
    assert.equal(await attr(page, "#bubble-default", "data-align"), "start");
    assert.match(await attr(page, "#bubble-default", "class"), /cn-bubble group\/bubble/);
    assert.equal(await attr(page, "#bubble-default > div", "data-slot"), "bubble-content");
    assert.equal(await attr(page, "#bubble-group", "data-slot"), "bubble-group");
    assert.equal(await attr(page, "#reactions-bottom-end", "data-slot"), "bubble-reactions");
    assert.equal(await attr(page, "#reactions-bottom-end", "data-side"), "bottom");
  },

  "variants: content colours as shadcn": async ({ page, assert }) => {
    const bg = await page.eval((vs) => Object.fromEntries(vs.map((v) => [v, getComputedStyle(document.querySelector(`#bubble-${v} > [data-slot=bubble-content]`)).backgroundColor])), VARIANTS);
    assert.equal(bg.default, await color(page, "var(--primary)"));
    assert.equal(bg.secondary, await color(page, "var(--secondary)"));
    assert.equal(bg.muted, await color(page, "var(--muted)"));
    assert.equal(bg.outline, await color(page, "var(--background)"));
    assert.equal(bg.ghost, "rgba(0, 0, 0, 0)");
    assert.equal(new Set(Object.values(bg)).size >= 6, true, "variants differ");
    assert.equal(await style(page, "#bubble-default > div", "color"), await color(page, "var(--primary-foreground)", "color"));
    assert.equal(await style(page, "#bubble-destructive > div", "color"), await color(page, "var(--destructive)", "color"));
    assert.equal(await style(page, "#bubble-outline > div", "border-top-color"), await color(page, "var(--border)", "borderTopColor"));
    assert.equal(await style(page, "#bubble-ghost > div", "padding-left"), "0px");
    assert.equal(await style(page, "#bubble-default > div", "padding-left"), "12px");
    assert.equal(await style(page, "#bubble-default > div", "border-top-left-radius"), "14px", "rounded-xl");
  },

  "align: end bubbles sit flush right; long text wraps at 80%": async ({ page, assert }) => {
    const col = await page.eval(() => document.getElementById("bubble-end").parentElement.getBoundingClientRect().toJSON());
    const end = await rect(page, "#bubble-end");
    const start = await rect(page, "#bubble-start");
    assert.near(end.right, col.right, 1);
    assert.near(start.left, col.left, 1);
    const long = await page.eval(() => {
      const b = document.getElementById("bubble-end").nextElementSibling;
      return b.getBoundingClientRect().width / b.parentElement.getBoundingClientRect().width;
    });
    assert.near(long, 0.8, 0.01);
  },

  "interactive content: button/link elements, hover colour, keyboard focus ring": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("bubble-button-default").tagName), "BUTTON");
    assert.equal(await attr(page, "#bubble-button-default", "type"), "button");
    assert.equal(await page.eval(() => document.getElementById("bubble-link").tagName), "A");
    const before = await style(page, "#bubble-button-secondary", "background-color");
    await page.hover("#bubble-button-secondary");
    await page.until((b) => getComputedStyle(document.getElementById("bubble-button-secondary")).backgroundColor !== b, { message: "no hover colour" }, before);
    await page.eval(() => document.getElementById("bubble-link").focus());
    await page.press("Shift+Tab");
    await page.press("Tab");
    assert.equal(await focused(page), "#bubble-link");
    const ring = await style(page, "#bubble-link", "box-shadow");
    assert.notEqual(ring, "none", "focus-visible ring");
    assert.equal(await style(page, "#bubble-button-default", "text-align"), "left");
  },

  "reactions: overlap the top/bottom edge at the start/end": async ({ page, assert }) => {
    for (const [side, align] of [["top", "start"], ["top", "end"], ["bottom", "start"], ["bottom", "end"]]) {
      const r = await rect(page, `#reactions-${side}-${align}`);
      const b = await page.eval((id) => document.getElementById(id).parentElement.getBoundingClientRect().toJSON(), `reactions-${side}-${align}`);
      if (side === "bottom") assert.near(r.bottom - b.bottom, r.height * 0.75, 1, `${side}-${align} translate-y-3/4`);
      else assert.near(b.top - r.top, r.height * 0.75, 1, `${side}-${align} -translate-y-3/4`);
      if (align === "start") assert.near(r.left - b.left, 12, 1, "left-3");
      else assert.near(b.right - r.right, 12, 1, "right-3");
    }
    assert.equal(await style(page, "#reactions-buttons", "padding-left"), "0px", "has-[button]:p-0");
    assert.equal(await style(page, "#reactions-top-end", "border-top-left-radius").then((v) => parseFloat(v) > 100), true, "rounded-full");
  },

  "group: consecutive bubbles 8px apart": async ({ page, assert }) => {
    const gap = await page.eval(() => {
      const [a, b] = document.querySelectorAll("#bubble-group > [data-slot=bubble]");
      return b.getBoundingClientRect().top - a.getBoundingClientRect().bottom;
    });
    assert.near(gap, 8, 0.5);
  },
};
