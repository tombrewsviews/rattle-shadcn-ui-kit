// Field: orientation, invalid/disabled state, errors.
import { attr, axName, style } from "./lib/dom.mjs";

export default {
  "choice card: a real checkbox highlights the checked card and is named by it": async ({ page, assert }) => {
    const card = 'label[for="c-k8s"]';
    const primary = await page.eval(() => {
      const p = document.createElement("div");
      p.style.color = "var(--primary)";
      document.body.append(p);
      const c = getComputedStyle(p).color;
      p.remove();
      return c;
    });
    assert.equal(await attr(page, "#c-k8s", "data-state"), "checked");
    assert.equal(await style(page, card, "border-top-color"), primary);
    assert.match(await axName(page, "#c-k8s"), /^Kubernetes/);
  },

  "vertical field stacks label over control with gap-3": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const f = document.querySelector('[data-demo="vertical"] [data-slot="field"]');
      const l = f.querySelector('[data-slot="field-label"]').getBoundingClientRect();
      const i = f.querySelector("input").getBoundingClientRect();
      return { gap: i.top - l.bottom, dir: getComputedStyle(f).flexDirection, role: f.getAttribute("role") };
    });
    assert.equal(r.dir, "column");
    assert.near(r.gap, 12, 0.5);
    assert.equal(r.role, "group");
  },

  "horizontal field is a row": async ({ page, assert }) => {
    assert.equal(await style(page, '[data-demo^="horizontal"] [data-slot="field"]', "flex-direction"), "row");
  },

  "responsive field is a row in a wide group and a column in a narrow one": async ({ page, assert }) => {
    const sel = '[data-demo^="responsive"] [data-slot="field"]';
    assert.equal(await style(page, sel, "flex-direction"), "row");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 600, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.settle();
    assert.equal(await style(page, sel, "flex-direction"), "column");
  },

  "invalid field: destructive label, alert error, aria wiring": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const f = document.querySelector('[data-demo="invalid-with-error"] [data-slot="field"]');
      const err = f.querySelector('[data-slot="field-error"]');
      const input = f.querySelector("input");
      return {
        invalid: f.dataset.invalid,
        labelColor: getComputedStyle(f.querySelector('[data-slot="field-label"]')).color,
        errorColor: getComputedStyle(err).color,
        role: err.getAttribute("role"),
        describedby: input.getAttribute("aria-describedby") === err.id,
        aria: input.getAttribute("aria-invalid"),
      };
    });
    assert.equal(r.invalid, "true");
    assert.equal(r.labelColor, r.errorColor, "label turns destructive");
    assert.equal(r.role, "alert");
    assert.ok(r.describedby);
    assert.equal(r.aria, "true");
  },

  "several errors become a de-duplicated list": async ({ page, assert }) => {
    const items = await page.eval(() => [...document.querySelectorAll('[data-demo^="several-errors"] [data-slot="field-error"] li')].map((li) => li.textContent));
    assert.deepEqual(items, ["At least 8 characters.", "At least one number."]);
  },

  "disabled field dims its label": async ({ page, assert }) => {
    assert.equal(await style(page, '[data-demo="disabled"] [data-slot="field-label"]', "opacity"), "0.5");
  },

  "separator with content shows the text over the rule": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const s = document.querySelector('[data-demo="separator-with-content"] [data-slot="field-separator"]');
      return { content: s.dataset.content, text: s.querySelector('[data-slot="field-separator-content"]').textContent };
    });
    assert.deepEqual(r, { content: "true", text: "Or continue with" });
  },
};
