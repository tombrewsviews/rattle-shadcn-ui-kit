// Card: all seven parts and the header grid with an action.
export default {
  "all seven data-slots are present": async ({ page, assert }) => {
    const slots = await page.eval(() => [...new Set([...document.querySelectorAll('[data-demo="all-seven-parts"] [data-slot^="card"]')].map((e) => e.dataset.slot))].sort());
    assert.deepEqual(slots, ["card", "card-action", "card-content", "card-description", "card-footer", "card-header", "card-title"]);
  },

  "the action sits top-right, beside title and description": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const q = (s) => {
        const b = document.querySelector(`[data-demo="all-seven-parts"] [data-slot="${s}"]`).getBoundingClientRect();
        return { left: b.left, right: b.right, top: b.top };
      };
      return { title: q("card-title"), action: q("card-action"), header: q("card-header") };
    });
    assert.ok(r.action.left >= r.title.right, `action (left ${r.action.left}) is right of the title (right ${r.title.right})`);
    assert.near(r.action.top, r.header.top, 1);
    assert.near(r.action.right, r.header.right - 24, 1, "px-6 padding");
  },

  "card spacing is shadcn's (py-6, gap-6, rounded-xl, border)": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const cs = getComputedStyle(document.querySelector('[data-demo="all-seven-parts"] [data-slot="card"]'));
      return [cs.paddingTop, cs.rowGap, cs.borderTopLeftRadius, cs.borderTopWidth];
    });
    assert.deepEqual(s, ["24px", "24px", "14px", "1px"]);
  },

  "border-b on the header adds pb-6": async ({ page, assert }) => {
    const pb = await page.eval(() => getComputedStyle(document.querySelector('[data-demo*="border-b"] [data-slot="card-header"]')).paddingBottom);
    assert.equal(pb, "24px");
  },
};
