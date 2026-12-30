// Alert: markup/ARIA, icon column, variants, title clamp.
export default {
  "parts carry data-slot and role=alert": async ({ page, assert }) => {
    const a = await page.eval(() => {
      const el = document.getElementById("alert-success");
      return {
        role: el.getAttribute("role"),
        variant: el.dataset.variant,
        slots: [...el.children].map((c) => c.getAttribute("data-slot") || c.tagName.toLowerCase()),
      };
    });
    assert.equal(a.role, "alert");
    assert.equal(a.variant, "default");
    assert.deepEqual(a.slots, ["svg", "alert-title", "alert-description"]);
  },

  "an icon gets a 16px column with a 12px gap; without one the text starts at the padding": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const a = box("#alert-success"), svg = box("#alert-success > svg"), t = box("#alert-success [data-slot=alert-title]");
      const b = box("#alert-no-icon"), bt = box("#alert-no-icon [data-slot=alert-title]");
      return { svgW: svg.width, svgLeft: svg.left - a.left, gap: t.left - svg.right, plainLeft: bt.left - b.left };
    });
    assert.equal(r.svgW, 16);
    assert.equal(r.svgLeft, 17); // border 1 + px-4
    assert.equal(r.gap, 12);
    assert.equal(r.plainLeft, 17);
  },

  "destructive: red text and icon, description at 90%": async ({ page, assert }) => {
    const c = await page.eval(() => {
      const el = document.getElementById("alert-destructive");
      const cs = (e) => getComputedStyle(e).color;
      return {
        root: cs(el),
        icon: getComputedStyle(el.querySelector("svg")).color,
        desc: cs(el.querySelector("[data-slot=alert-description]")),
        def: cs(document.querySelector("#alert-success [data-slot=alert-description]")),
      };
    });
    assert.equal(c.icon, c.root);
    assert.notEqual(c.desc, c.def);
    assert.match(c.desc, /\/ 0\.9\)$/, "text-destructive/90");
  },

  "a long title is clamped to one line": async ({ page, assert }) => {
    const h = await page.eval(() => {
      const t = document.querySelector("#alert-long-title [data-slot=alert-title]");
      return { h: t.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(t).lineHeight) };
    });
    assert.ok(h.h <= h.lh + 1, `title height ${h.h} > line ${h.lh}`);
  },
};
