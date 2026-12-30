// Aspect Ratio: Radix wrapper + inner slot, box keeps the ratio, children fill it.
export default {
  "wrapper holds the data-slot element, which gets the caller's id": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const el = document.getElementById("ratio-16-9");
      return { slot: el.dataset.slot, wrapper: el.parentElement.hasAttribute("data-radix-aspect-ratio-wrapper"), pos: getComputedStyle(el).position };
    });
    assert.deepEqual(m, { slot: "aspect-ratio", wrapper: true, pos: "absolute" });
  },

  "every box has its ratio and the image fills it": async ({ page, assert }) => {
    const r = await page.eval(() =>
      [["ratio-16-9", 16 / 9], ["ratio-1-1", 1], ["ratio-4-3", 4 / 3], ["ratio-3-4", 3 / 4], ["ratio-21-9", 21 / 9], ["ratio-content", 4 / 3]].map(([id, want]) => {
        const el = document.getElementById(id);
        const b = el.getBoundingClientRect();
        const img = el.querySelector("img");
        const i = img ? img.getBoundingClientRect() : b;
        return [id, b.width / b.height, want, i.width === b.width && i.height === b.height];
      })
    );
    for (const [id, got, want, fills] of r) {
      assert.near(got, want, 0.02, id);
      assert.ok(fills, `${id}: child fills the box`);
    }
  },

  "the ratio survives a CSP that drops inline styles (applied by JS from data-ratio)": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const w = document.getElementById("ratio-4-3").parentElement;
      w.removeAttribute("style");
      const clone = w.cloneNode(true);
      clone.querySelector("[data-slot=aspect-ratio]").id = "ratio-clone";
      w.after(clone);
      Castanet.init(clone.parentElement);
      const b = clone.getBoundingClientRect();
      return b.width / b.height;
    });
    assert.near(r, 4 / 3, 0.02);
  },
};
