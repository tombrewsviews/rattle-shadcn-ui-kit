// Badge: variants, links (asChild), icons, focus ring, aria-invalid.
export default {
  "every variant renders a span with its data-variant": async ({ page, assert }) => {
    const v = await page.eval(() =>
      [...document.querySelectorAll('[data-demo="variant"] [data-slot=badge]')].map((b) => ({
        tag: b.tagName, variant: b.dataset.variant, bg: getComputedStyle(b).backgroundColor, h: b.getBoundingClientRect().height,
      }))
    );
    assert.deepEqual(v.map((x) => x.variant), ["default", "secondary", "destructive", "outline", "ghost", "link"]);
    assert.ok(v.every((x) => x.tag === "SPAN"));
    assert.notEqual(v[0].bg, "rgba(0, 0, 0, 0)");
    assert.equal(v[3].bg, "rgba(0, 0, 0, 0)");
    assert.ok(v.every((x) => Math.abs(x.h - 22) <= 1), "py-0.5 + text-xs + border = 22px");
  },

  "icons are 12px": async ({ page, assert }) => {
    const w = await page.eval(() => [...document.querySelectorAll('[data-demo="icon"] [data-slot=badge] > svg')].map((s) => parseFloat(getComputedStyle(s).width)));
    assert.ok(w.length >= 8);
    assert.ok(w.every((x) => x === 12), JSON.stringify(w));
  },

  "href renders a link that gets the hover colour": async ({ page, assert }) => {
    const before = await page.eval(() => getComputedStyle(document.getElementById("badge-link-outline")).backgroundColor);
    const tag = await page.eval(() => document.getElementById("badge-link-outline").tagName);
    assert.equal(tag, "A");
    await page.hover("#badge-link-outline");
    await page.settle();
    const after = await page.eval(() => getComputedStyle(document.getElementById("badge-link-outline")).backgroundColor);
    assert.notEqual(after, before);
  },

  "a span badge does not change on hover": async ({ page, assert }) => {
    const sel = '[data-demo="variant"] [data-variant="outline"]';
    const before = await page.eval((s) => getComputedStyle(document.querySelector(s)).backgroundColor, sel);
    await page.hover(sel);
    await page.settle();
    assert.equal(await page.eval((s) => getComputedStyle(document.querySelector(s)).backgroundColor, sel), before);
  },

  "keyboard focus on a link badge shows the 3px ring": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("badge-link-default").focus());
    await page.press("Tab");
    await page.press("Shift+Tab");
    await page.settle();
    const s = await page.eval(() => ({ id: document.activeElement.id, shadow: getComputedStyle(document.activeElement).boxShadow }));
    assert.equal(s.id, "badge-link-default");
    assert.match(s.shadow, /0px 0px 0px 3px/);
  },

  "aria-invalid beats the outline variant's border colour, as in shadcn": async ({ page, assert }) => {
    const c = await page.eval(() => ({
      invalid: getComputedStyle(document.getElementById("badge-invalid")).borderTopColor,
      outline: getComputedStyle(document.querySelector('[data-demo="variant"] [data-variant="outline"]')).borderTopColor,
    }));
    assert.notEqual(c.invalid, c.outline);
  },
};
