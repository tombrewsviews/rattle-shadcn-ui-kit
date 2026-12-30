// Button Group: role, joined borders and corners (horizontal and vertical), nested gap,
// separator, text cell, input stretch, a dropdown trigger inside joins the group.
import { attr, rect, style } from "./lib/dom.mjs";

const kids = (page, sel) =>
  page.eval((s) => [...document.querySelector(s).children].map((c) => {
    const cs = getComputedStyle(c);
    return { tl: cs.borderTopLeftRadius, tr: cs.borderTopRightRadius, bl: cs.borderBottomLeftRadius, l: cs.borderLeftWidth, t: cs.borderTopWidth };
  }), sel);

export default {
  "markup: role=group, data-slot, orientation": async ({ page, assert }) => {
    assert.equal(await attr(page, "#bg-horizontal", "role"), "group");
    assert.equal(await attr(page, "#bg-horizontal", "data-slot"), "button-group");
    assert.equal(await attr(page, "#bg-horizontal", "data-orientation"), "horizontal");
    assert.equal(await attr(page, "#bg-vertical", "data-orientation"), "vertical");
    assert.equal(await attr(page, "#bg-separator-line", "data-slot"), "button-group-separator");
  },

  "horizontal: only the outer corners are rounded, inner left borders removed": async ({ page, assert }) => {
    const k = await kids(page, "#bg-horizontal");
    assert.notEqual(k[0].tl, "0px");
    assert.equal(k[0].tr, "0px");
    assert.equal(k[1].tl, "0px");
    assert.equal(k[1].tr, "0px");
    assert.equal(k[1].l, "0px");
    assert.equal(k[2].tl, "0px");
    assert.notEqual(k[2].tr, "0px");
    const a = await rect(page, "#bg-horizontal > :nth-child(1)");
    const b = await rect(page, "#bg-horizontal > :nth-child(2)");
    assert.near(b.left, a.right, 0.5);
  },

  "vertical: stacked, top corners on the first only, inner top borders removed": async ({ page, assert }) => {
    const k = await kids(page, "#bg-vertical");
    assert.notEqual(k[0].tl, "0px");
    assert.equal(k[0].bl, "0px");
    assert.equal(k[1].tl, "0px");
    assert.equal(k[1].t, "0px");
    const a = await rect(page, "#bg-vertical > :nth-child(1)");
    const b = await rect(page, "#bg-vertical > :nth-child(2)");
    assert.near(b.top, a.bottom, 0.5);
    assert.near(b.left, a.left, 0.5);
  },

  "nested groups are spaced by 0.5rem": async ({ page, assert }) => {
    assert.equal(await style(page, "#bg-nested", "column-gap"), "8px");
    assert.equal(await style(page, "#bg-horizontal", "column-gap"), "normal");
  },

  "separator: a 1px input-coloured line stretched to the buttons' height": async ({ page, assert }) => {
    const s = await rect(page, "#bg-separator-line");
    const b = await rect(page, "#bg-separator > :first-child");
    assert.near(s.width, 1, 0.01);
    assert.near(s.height, b.height, 0.5);
  },

  "input grows; text cell matches the input height": async ({ page, assert }) => {
    const g = await rect(page, "#bg-input");
    const i = await rect(page, "#bg-input input");
    assert.ok(i.width > g.width / 2, "input flex-1");
    const t = await rect(page, "#bg-text > :first-child");
    const u = await rect(page, "#bg-url");
    assert.near(t.height, u.height, 0.5);
    assert.equal(await attr(page, "#bg-text > :first-child", "for"), "bg-url");
    assert.equal(await page.eval(() => document.querySelector("#bg-text > label").tagName), "LABEL");
  },

  "a dropdown trigger inside joins the group and still opens its menu": async ({ page, assert }) => {
    assert.equal(await style(page, "#bg-follow-more", "border-top-left-radius"), "0px");
    assert.equal(await style(page, "#bg-follow-more", "border-left-width"), "0px");
    assert.notEqual(await style(page, "#bg-follow-more", "border-top-right-radius"), "0px");
    assert.equal(await style(page, "#bg-more", "border-top-left-radius"), "0px");
    await page.click("#bg-more");
    await page.until(() => document.getElementById("bg-more-menu").matches(":popover-open"));
  },
};
