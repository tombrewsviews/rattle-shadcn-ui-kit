// Button: markup and computed styles of variants, sizes, link and disabled.
export default {
  "sizes have shadcn's heights": async ({ page, assert }) => {
    const h = await page.eval(() =>
      Object.fromEntries(
        [...document.querySelectorAll('[data-demo="text-sizes"] [data-slot="button"], [data-demo="icon-sizes"] [data-slot="button"]')].map((b) => [
          b.dataset.size,
          [b.getBoundingClientRect().width, b.getBoundingClientRect().height],
        ])
      )
    );
    assert.equal(h.xs[1], 24);
    assert.equal(h.sm[1], 32);
    assert.equal(h.default[1], 36);
    assert.equal(h.lg[1], 40);
    assert.deepEqual(h["icon-xs"], [24, 24]);
    assert.deepEqual(h["icon-sm"], [32, 32]);
    assert.deepEqual(h.icon, [36, 36]);
    assert.deepEqual(h["icon-lg"], [40, 40]);
  },

  "every variant renders with its data attributes and a background or text colour": async ({ page, assert }) => {
    const v = await page.eval(() =>
      [...document.querySelectorAll('[data-demo="variant"] [data-slot="button"]')].map((b) => ({
        variant: b.dataset.variant,
        bg: getComputedStyle(b).backgroundColor,
        color: getComputedStyle(b).color,
        type: b.getAttribute("type"),
      }))
    );
    assert.deepEqual(v.map((x) => x.variant), ["default", "destructive", "outline", "secondary", "ghost", "link"]);
    assert.ok(v.every((x) => x.type === "button"));
    assert.notEqual(v[0].bg, "rgba(0, 0, 0, 0)", "default has a background");
    assert.equal(v[4].bg, "rgba(0, 0, 0, 0)", "ghost has none");
  },

  "svg icons are 16px (12px at xs) unless sized": async ({ page, assert }) => {
    const s = await page.eval(() => ({
      plus: document.querySelector('[data-demo="icon-and-text"] .lucide-plus').getBoundingClientRect().width,
      check: document.querySelector('[data-demo="icon-and-text"] [data-size="xs"] .lucide-check').getBoundingClientRect().width,
    }));
    assert.equal(s.plus, 16);
    assert.equal(s.check, 12);
  },

  "href renders a link; a disabled link has no href": async ({ page, assert }) => {
    const l = await page.eval(() =>
      [...document.querySelectorAll('[data-demo="href"] [data-slot="button"]')].map((a) => ({
        tag: a.tagName,
        href: a.getAttribute("href"),
        disabled: a.getAttribute("aria-disabled"),
        opacity: getComputedStyle(a).opacity,
      }))
    );
    assert.ok(l.every((x) => x.tag === "A"));
    assert.equal(l[0].href, "#variants");
    assert.equal(l[3].href, null);
    assert.equal(l[3].disabled, "true");
    assert.equal(l[3].opacity, "0.5");
  },

  "disabled buttons are dimmed and inert": async ({ page, assert }) => {
    const d = await page.eval(() =>
      [...document.querySelectorAll('[data-demo="disabled"] button')].map((b) => [b.disabled, getComputedStyle(b).opacity, getComputedStyle(b).pointerEvents])
    );
    assert.equal(d.length, 6);
    assert.ok(d.every(([dis, op, pe]) => dis && op === "0.5" && pe === "none"));
  },

  "keyboard focus shows the 3px ring": async ({ page, assert }) => {
    await page.eval(() => document.querySelector('[data-demo="variant"] [data-variant="outline"]').focus({ focusVisible: true }));
    await page.press("Tab");
    await page.press("Shift+Tab");
    await page.settle(); // transition-all / transition-[color,box-shadow]
    const shadow = await page.eval(() => getComputedStyle(document.activeElement).boxShadow);
    assert.match(shadow, /0px 0px 0px 3px/);
  },
};
