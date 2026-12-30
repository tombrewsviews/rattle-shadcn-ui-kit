// Skeleton: markup, pulse animation, accent background.
export default {
  "renders a pulsing, rounded accent block": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const el = document.getElementById("skeleton-line");
      const cs = getComputedStyle(el);
      return { slot: el.dataset.slot, anim: cs.animationName, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, w: el.getBoundingClientRect().width };
    });
    assert.equal(s.slot, "skeleton");
    assert.equal(s.anim, "pulse");
    assert.notEqual(s.bg, "rgba(0, 0, 0, 0)");
    assert.notEqual(s.radius, "0px");
    assert.equal(s.w, 250);
  },

  "the caller's style overrides the radius (round avatar placeholder)": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const el = document.getElementById("skeleton-avatar");
      const b = el.getBoundingClientRect();
      return [b.width, b.height, getComputedStyle(el).borderTopLeftRadius];
    });
    assert.deepEqual(r.slice(0, 2), [48, 48]);
    assert.equal(r[2], "9999px");
  },
};
