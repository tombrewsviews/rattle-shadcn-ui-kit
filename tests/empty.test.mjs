// Empty: markup, centred layout, media variants, description links.
export default {
  "parts carry shadcn's data-slots (media is empty-icon)": async ({ page, assert }) => {
    const s = await page.eval(() => [...document.querySelectorAll("#empty-demo [data-slot]")].map((e) => e.dataset.slot).filter((s) => s.startsWith("empty")));
    assert.deepEqual(s, ["empty-header", "empty-icon", "empty-title", "empty-description", "empty-content"]);
    assert.equal(await page.eval(() => document.getElementById("empty-demo-media").dataset.variant), "icon");
  },

  "content is centred with shadcn's padding and gaps": async ({ page, assert }) => {
    const g = await page.eval(() => {
      const e = document.getElementById("empty-demo"), h = e.querySelector("[data-slot=empty-header]");
      const er = e.getBoundingClientRect(), hr = h.getBoundingClientRect();
      return { center: (hr.left + hr.right) / 2 - (er.left + er.right) / 2, pad: getComputedStyle(e).paddingTop, gap: getComputedStyle(e).rowGap, maxw: getComputedStyle(h).maxWidth, align: getComputedStyle(e).textAlign };
    });
    assert.near(g.center, 0, 1);
    assert.equal(g.pad, "48px"); // md:p-12
    assert.equal(g.gap, "24px");
    assert.equal(g.maxw, "384px");
    assert.equal(g.align, "center");
  },

  "icon media is a 40px muted tile with a 24px icon; default media is transparent": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const i = document.getElementById("empty-demo-media"), d = document.getElementById("empty-media-default");
      return { w: i.getBoundingClientRect().width, svg: i.querySelector("svg").getBoundingClientRect().width, bg: getComputedStyle(i).backgroundColor, dbg: getComputedStyle(d).backgroundColor };
    });
    assert.equal(m.w, 40);
    assert.equal(m.svg, 24);
    assert.notEqual(m.bg, "rgba(0, 0, 0, 0)");
    assert.equal(m.dbg, "rgba(0, 0, 0, 0)");
  },

  "a spinner in icon media keeps its own 16px": async ({ page, assert }) => {
    assert.equal(await page.eval(() => parseFloat(getComputedStyle(document.querySelector("#empty-spinner-media svg")).width)), 16);
  },

  "border is dashed, width 0 unless the caller adds one": async ({ page, assert }) => {
    const b = await page.eval(() => ["empty-demo", "empty-outline"].map((id) => [getComputedStyle(document.getElementById(id)).borderTopStyle, getComputedStyle(document.getElementById(id)).borderTopWidth]));
    assert.deepEqual(b, [["dashed", "0px"], ["dashed", "1px"]]);
  },

  "description links are underlined": async ({ page, assert }) => {
    assert.match(await page.eval(() => getComputedStyle(document.querySelector("#empty-404 [data-slot=empty-description] a")).textDecorationLine), /underline/);
  },
};
