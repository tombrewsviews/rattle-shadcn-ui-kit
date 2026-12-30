// Spinner: role=status + label, 16px default, sizes, spinning, its size kept inside buttons.
export default {
  "is an svg with role=status and aria-label=Loading, 16px": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const el = document.getElementById("spinner-default");
      const cs = getComputedStyle(el);
      return { tag: el.tagName.toLowerCase(), role: el.getAttribute("role"), label: el.getAttribute("aria-label"), hidden: el.getAttribute("aria-hidden"), w: parseFloat(cs.width), h: parseFloat(cs.height), lucide: el.classList.contains("lucide-loader-circle") };
    });
    assert.deepEqual(s, { tag: "svg", role: "status", label: "Loading", hidden: null, w: 16, h: 16, lucide: true });
  },

  "spins": async ({ page, assert }) => {
    const a = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("spinner-default"));
      return [cs.animationName, cs.animationIterationCount];
    });
    assert.deepEqual(a, ["spin", "infinite"]);
  },

  ".size(px) sets the box": async ({ page, assert }) => {
    const w = await page.eval(() => ["spinner-12", "spinner-32"].map((id) => parseFloat(getComputedStyle(document.getElementById(id)).width)));
    assert.deepEqual(w, [12, 32]);
  },

  "keeps 16px inside an xs button, as shadcn's size-4 class does": async ({ page, assert }) => {
    const w = await page.eval(() => parseFloat(getComputedStyle(document.querySelector("#spinner-button-xs svg")).width));
    assert.equal(w, 16);
  },

  "keeps spinning under prefers-reduced-motion (it is the only sign of loading)": async ({ page, assert }) => {
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    try {
      const a = await page.eval(() => {
        const cs = getComputedStyle(document.getElementById("spinner-default"));
        return [cs.animationIterationCount, parseFloat(cs.animationDuration) >= 0.5];
      });
      assert.deepEqual(a, ["infinite", true]);
    } finally {
      await page.send("Emulation.setEmulatedMedia", { features: [] });
    }
  },
};
