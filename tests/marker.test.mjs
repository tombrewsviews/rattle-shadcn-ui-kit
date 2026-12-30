// Marker: markup, the three variants' computed styles, icon sizing and links.
import { attr, rect, style } from "./lib/dom.mjs";

export default {
  "markup: data-slot, data-variant, aria-hidden icon": async ({ page, assert }) => {
    assert.equal(await attr(page, "#marker-default", "data-slot"), "marker");
    assert.equal(await attr(page, "#marker-default", "data-variant"), "default");
    assert.match(await attr(page, "#marker-default", "class"), /cn-marker group\/marker/);
    assert.equal(await attr(page, "#marker-icon [data-slot=marker-icon]", "aria-hidden"), "true");
    assert.equal(await attr(page, "#marker-icon [data-slot=marker-content]", "class"), "cn-marker-content");
  },

  "default: muted small text, gap-2, min-h-4": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("marker-default"));
      return { fs: cs.fontSize, gap: cs.columnGap, minH: cs.minHeight, display: cs.display };
    });
    assert.deepEqual(s, { fs: "14px", gap: "8px", minH: "16px", display: "flex" });
    assert.equal(await style(page, "#marker-default", "color"), await page.eval(() => { const d = document.createElement("i"); d.style.color = "var(--muted-foreground)"; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }));
  },

  "separator: hairlines on both sides, content centred and not stretched": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const el = document.getElementById("marker-separator");
      const b = getComputedStyle(el, "::before");
      const a = getComputedStyle(el, "::after");
      const c = el.querySelector("[data-slot=marker-content]").getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { bh: b.height, ah: a.height, bflex: b.flexGrow, cx: c.left + c.width / 2, mid: r.left + r.width / 2 };
    });
    assert.equal(s.bh, "1px");
    assert.equal(s.ah, "1px");
    assert.equal(s.bflex, "1");
    assert.near(s.cx, s.mid, 1.5);
  },

  "border: bottom border and pb-2": async ({ page, assert }) => {
    assert.equal(await style(page, "#marker-border", "border-bottom-width"), "1px");
    assert.equal(await style(page, "#marker-border", "padding-bottom"), "8px");
    assert.equal(await style(page, "#marker-default", "border-bottom-width"), "0px");
  },

  "icon is 16px and vertically centred on the text": async ({ page, assert }) => {
    const i = await rect(page, "#marker-icon [data-slot=marker-icon] svg");
    const c = await rect(page, "#marker-icon [data-slot=marker-content]");
    assert.equal(i.width, 16);
    assert.near(i.top + i.height / 2, c.top + c.height / 2, 1);
  },

  "links: a marker rendered as <a> and links inside content are underlined": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("marker-link").tagName), "A");
    assert.equal(await attr(page, "#marker-link", "href"), "#history");
    assert.match(await style(page, "#marker-link", "text-decoration-line"), /underline/);
    assert.match(await style(page, "#marker-content-link a", "text-decoration-line"), /underline/);
    await page.hover("#marker-link");
    const fg = await page.eval(() => { const d = document.createElement("i"); d.style.color = "var(--foreground)"; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    await page.until((c) => getComputedStyle(document.getElementById("marker-link")).color === c, { message: "hover colour" }, fg);
  },
};
