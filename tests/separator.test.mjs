// Separator: Radix ARIA (decorative vs semantic), orientation sizes.
export default {
  "decorative separators are role=none with data-orientation": async ({ page, assert }) => {
    const s = await page.eval(() => ["separator-h", "separator-v"].map((id) => {
      const el = document.getElementById(id);
      return [el.getAttribute("role"), el.dataset.orientation, el.getAttribute("aria-orientation")];
    }));
    assert.deepEqual(s, [["none", "horizontal", null], ["none", "vertical", null]]);
  },

  "semantic separators are role=separator; vertical ones get aria-orientation": async ({ page, assert }) => {
    const s = await page.eval(() => ["separator-semantic", "separator-semantic-v"].map((id) => {
      const el = document.getElementById(id);
      return [el.getAttribute("role"), el.getAttribute("aria-orientation")];
    }));
    assert.deepEqual(s, [["separator", null], ["separator", "vertical"]]);
  },

  "horizontal is 1px high and full width; vertical 1px wide and full height": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const b = (id) => document.getElementById(id).getBoundingClientRect();
      const h = b("separator-h"), v = b("separator-v"), row = b("separator-row"), parent = document.getElementById("separator-h").parentElement.getBoundingClientRect();
      return { hh: h.height, hw: h.width, pw: parent.width, vw: v.width, vh: v.height, rowH: row.height, bg: getComputedStyle(document.getElementById("separator-h")).backgroundColor };
    });
    assert.equal(r.hh, 1);
    assert.equal(r.hw, r.pw);
    assert.equal(r.vw, 1);
    assert.equal(r.vh, r.rowH);
    assert.notEqual(r.bg, "rgba(0, 0, 0, 0)");
  },
};
