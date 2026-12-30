// Message: markup, end alignment (row-reverse, content flush right), avatar placement and its
// lift over a footer, header/footer padding (ghost bubbles drop it), group spacing.
import { attr, rect, style } from "./lib/dom.mjs";

export default {
  "markup: data-slots and data-align": async ({ page, assert }) => {
    assert.equal(await attr(page, "#message-start", "data-slot"), "message");
    assert.equal(await attr(page, "#message-start", "data-align"), "start");
    assert.equal(await attr(page, "#message-end", "data-align"), "end");
    assert.match(await attr(page, "#message-start", "class"), /group\/message/);
    for (const slot of ["message-avatar", "message-content"]) {
      assert.ok(await page.eval((s) => !!document.querySelector(`#message-start > [data-slot=${s}]`), slot), slot);
    }
    assert.equal(await attr(page, "#message-header", "data-slot"), "message-header");
    assert.equal(await attr(page, "#message-footer", "data-slot"), "message-footer");
    assert.equal(await attr(page, "#message-group", "data-slot"), "message-group");
  },

  "start: avatar left at the bottom; end: avatar right, content flush right": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const r = (q) => document.querySelector(q).getBoundingClientRect().toJSON();
      return {
        row: r("#message-start"),
        av: r("#message-start > [data-slot=message-avatar]"),
        bub: r("#message-start [data-slot=bubble]"),
        erow: r("#message-end"),
        eav: r("#message-end > [data-slot=message-avatar]"),
        ebub: r("#message-end [data-slot=bubble]"),
      };
    });
    assert.near(s.av.left, s.row.left, 1);
    assert.near(s.av.bottom, s.row.bottom, 1, "self-end");
    assert.near(s.bub.left, s.av.right + 8, 1, "gap-2");
    assert.near(s.eav.right, s.erow.right, 1, "row-reverse");
    assert.near(s.ebub.right, s.eav.left - 8, 1, "bubble flush against the avatar");
    assert.equal(await style(page, "#message-start > [data-slot=message-avatar]", "border-top-left-radius").then((v) => parseFloat(v) > 100), true);
  },

  "avatar lifts above the footer (-translate-y-8)": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const av = document.querySelector("#message-hf > [data-slot=message-avatar]").getBoundingClientRect();
      const bub = document.querySelector("#message-hf [data-slot=bubble]").getBoundingClientRect();
      const row = document.getElementById("message-hf").getBoundingClientRect();
      return { avBottom: av.bottom, rowBottom: row.bottom, bubBottom: bub.bottom };
    });
    assert.near(s.rowBottom - s.avBottom, 32, 1);
    const t = await style(page, "#message-start > [data-slot=message-avatar]", "translate");
    assert.ok(t === "none" || t === "0px", "no lift without a footer");
  },

  "header and footer: muted xs, px-3; end footer right-aligned; ghost drops the padding": async ({ page, assert }) => {
    assert.equal(await style(page, "#message-header", "font-size"), "12px");
    assert.equal(await style(page, "#message-header", "padding-left"), "12px");
    assert.equal(await style(page, "#message-footer", "font-weight"), "500");
    assert.equal(await style(page, "#message-ghost-header", "padding-left"), "0px");
    const f = await rect(page, "#message-footer-end");
    const c = await page.eval(() => document.querySelector("#message-hf-end [data-slot=message-content]").getBoundingClientRect().toJSON());
    assert.near(f.right, c.right, 1, "self-end / justify-end");
    const fs = await page.eval(() => {
      const el = document.getElementById("message-footer-end");
      return el.firstChild.nodeType === 3 ? (() => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; })() : 0;
    });
    assert.near(fs, f.right - 12, 1.5, "text ends at px-3");
  },

  "content stacks children 10px apart": async ({ page, assert }) => {
    const gap = await page.eval(() => {
      const kids = document.querySelectorAll("#message-hf [data-slot=message-content] > *");
      return kids[1].getBoundingClientRect().top - kids[0].getBoundingClientRect().bottom;
    });
    assert.near(gap, 10, 0.5);
  },
};
