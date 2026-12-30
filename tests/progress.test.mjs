// Progress: Radix ARIA/data attributes, indicator geometry, indeterminate, max, live updates.
export default {
  "root is a progressbar with Radix's attributes": async ({ page, assert }) => {
    const a = await page.eval(() => {
      const el = document.getElementById("progress-demo");
      const n = (k) => el.getAttribute(k);
      const ind = el.firstElementChild;
      return [n("role"), n("aria-valuemin"), n("aria-valuemax"), n("aria-valuenow"), n("aria-valuetext"), n("data-state"), n("data-value"), n("data-max"), ind.dataset.slot, ind.dataset.state];
    });
    assert.deepEqual(a, ["progressbar", "0", "100", "66", "66%", "loading", "66", "100", "progress-indicator", "loading"]);
  },

  "the indicator covers value% of the track": async ({ page, assert }) => {
    const r = await page.eval(() =>
      [0, 13, 33, 50, 80, 100].map((v) => {
        const el = document.getElementById("progress-" + v);
        const a = el.getBoundingClientRect(), b = el.firstElementChild.getBoundingClientRect();
        return [v, Math.max(0, Math.min(b.right, a.right) - a.left) / a.width * 100, el.dataset.state];
      })
    );
    for (const [v, pct, state] of r) {
      assert.near(pct, v, 0.5, `value ${v}`);
      assert.equal(state, v === 100 ? "complete" : "loading");
    }
  },

  "no value or an out-of-range value is indeterminate, with no valuenow": async ({ page, assert }) => {
    const s = await page.eval(() => ["progress-indeterminate", "progress-out-of-range"].map((id) => {
      const el = document.getElementById(id);
      return [el.dataset.state, el.getAttribute("aria-valuenow"), el.hasAttribute("data-value")];
    }));
    assert.deepEqual(s, [["indeterminate", null, false], ["indeterminate", null, false]]);
  },

  "max scales the bar and the value text": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const el = document.getElementById("progress-max");
      const a = el.getBoundingClientRect(), b = el.firstElementChild.getBoundingClientRect();
      return { text: el.getAttribute("aria-valuetext"), max: el.getAttribute("aria-valuemax"), pct: (b.right - a.left) / a.width * 100 };
    });
    assert.equal(s.text, "38%");
    assert.equal(s.max, "8");
    assert.near(s.pct, 37.5, 0.5);
  },

  "Castanet.progress.set updates value, ARIA, state and emits value-change": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const el = document.getElementById("progress-live");
      let got = null;
      el.addEventListener("castanet:value-change", (e) => (got = e.detail));
      Castanet.progress.set(el, 100);
      const done = [el.dataset.state, el.getAttribute("aria-valuenow"), el.firstElementChild.dataset.state, got && got.value];
      Castanet.progress.set(el, null);
      return { done, after: [el.dataset.state, el.getAttribute("aria-valuenow"), el.firstElementChild.style.transform] };
    });
    assert.deepEqual(r.done, ["complete", "100", "complete", 100]);
    assert.deepEqual(r.after, ["indeterminate", null, "translateX(-100%)"]);
  },

  "re-initialising is harmless": async ({ page, assert }) => {
    const t = await page.eval(() => {
      Castanet.init(document);
      Castanet.init(document);
      return document.getElementById("progress-demo").firstElementChild.style.transform;
    });
    assert.equal(t, "translateX(-34%)");
  },

  "set(): aria-valuetext rounds the raw percentage once, as Radix": async ({ page, assert }) => {
    const t = await page.eval(() => {
      const el = document.getElementById("progress-live");
      Castanet.progress.set(el, 12.4951);
      return el.getAttribute("aria-valuetext");
    });
    assert.equal(t, "12%");
  },
};
