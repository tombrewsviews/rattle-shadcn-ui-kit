// Textarea: markup, min height, growth, focus ring, invalid and disabled styles.
import { attr, style } from "./lib/dom.mjs";

const destructive = (page) =>
  page.eval(() => {
    const p = document.createElement("div");
    p.style.color = "var(--destructive)";
    document.body.append(p);
    return getComputedStyle(p).color;
  });

export default {
  "renders a full-width textarea, min-h-16, rounded-md, data-slot": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const t = document.getElementById("t-default");
      const cs = getComputedStyle(t);
      return { tag: t.tagName, slot: t.dataset.slot, h: t.getBoundingClientRect().height, w: t.getBoundingClientRect().width, pw: t.parentElement.getBoundingClientRect().width, radius: cs.borderTopLeftRadius, px: cs.paddingLeft };
    });
    assert.equal(r.tag, "TEXTAREA");
    assert.equal(r.slot, "textarea");
    assert.ok(r.h >= 64, `min-h-16, got ${r.h}`);
    assert.equal(r.w, r.pw);
    assert.equal(r.radius, "8px");
    assert.equal(r.px, "12px");
  },

  "field-sizing content: grows as lines are typed": async ({ page, assert }) => {
    await page.click("#t-default");
    const before = await page.eval(() => document.getElementById("t-default").getBoundingClientRect().height);
    for (let i = 0; i < 6; i++) await page.press("Enter");
    await page.type("end");
    const after = await page.eval(() => document.getElementById("t-default").getBoundingClientRect().height);
    assert.ok(after > before + 40, `${before} -> ${after}`);
    assert.equal(await page.eval(() => document.getElementById("t-default").value), "\n\n\n\n\n\nend");
  },

  "keyboard focus shows the 3px ring and ring border": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("t-label").focus());
    await page.settle();
    assert.match(await style(page, "#t-label", "box-shadow"), /3px/);
    const [border, ring] = await page.eval(() => {
      const p = document.createElement("div");
      p.style.color = "var(--ring)";
      document.body.append(p);
      return [getComputedStyle(document.getElementById("t-label")).borderTopColor, getComputedStyle(p).color];
    });
    assert.equal(border, ring);
  },

  "invalid: destructive border; disabled: dimmed; readonly keeps text": async ({ page, assert }) => {
    assert.equal(await attr(page, "#t-invalid", "aria-invalid"), "true");
    assert.equal(await style(page, "#t-invalid", "border-top-color"), await destructive(page));
    assert.equal(await style(page, "#t-disabled", "opacity"), "0.5");
    assert.equal(await style(page, "#t-disabled", "cursor"), "not-allowed");
    assert.equal(await page.eval(() => document.getElementById("t-readonly").readOnly), true);
  },

  "label and description are wired": async ({ page, assert }) => {
    assert.equal(await attr(page, "#t-text", "aria-describedby"), "t-text-desc");
    await page.click('label[for="t-label"]');
    assert.equal(await page.eval(() => document.activeElement.id), "t-label");
  },

  "submits its value in a form": async ({ page, assert }) => {
    await page.click("#t-feedback");
    await page.type("Nice");
    const v = await page.eval(() => new FormData(document.getElementById("t-feedback").form).get("feedback"));
    assert.equal(v, "Nice");
  },
};
