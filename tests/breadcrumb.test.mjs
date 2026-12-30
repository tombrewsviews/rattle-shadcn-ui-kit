// Breadcrumb: markup/ARIA, the shadcn look (muted list, foreground page, 14px separators,
// 36px ellipsis box) and the ellipsis dropdown composition.
import { attr, isShown, rect, style } from "./lib/dom.mjs";

export default {
  "markup: nav > ol > li, aria on page, separator and ellipsis": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const nav = document.querySelector('[data-demo="ellipsis-for-hidden-levels"] [data-slot="breadcrumb"]');
      return {
        tag: nav.tagName,
        label: nav.getAttribute("aria-label"),
        list: nav.firstElementChild.tagName + ":" + nav.firstElementChild.dataset.slot,
        items: [...nav.querySelectorAll("ol > li")].map((li) => li.dataset.slot),
        page: (() => {
          const p = nav.querySelector('[data-slot="breadcrumb-page"]');
          return [p.getAttribute("role"), p.getAttribute("aria-disabled"), p.getAttribute("aria-current")];
        })(),
        sep: (() => {
          const s = nav.querySelector('[data-slot="breadcrumb-separator"]');
          return [s.getAttribute("role"), s.getAttribute("aria-hidden"), !!s.querySelector("svg.lucide-chevron-right")];
        })(),
        ellipsis: (() => {
          const e = nav.querySelector('[data-slot="breadcrumb-ellipsis"]');
          return [e.getAttribute("role"), e.getAttribute("aria-hidden"), e.querySelector(".sr-only").textContent];
        })(),
      };
    });
    assert.equal(m.tag, "NAV");
    assert.equal(m.label, "breadcrumb");
    assert.equal(m.list, "OL:breadcrumb-list");
    assert.deepEqual(m.items, ["breadcrumb-item", "breadcrumb-separator", "breadcrumb-item", "breadcrumb-separator", "breadcrumb-item", "breadcrumb-separator", "breadcrumb-item"]);
    assert.deepEqual(m.page, ["link", "true", "page"]);
    assert.deepEqual(m.sep, ["presentation", "true", true]);
    assert.deepEqual(m.ellipsis, ["presentation", "true", "More"]);
  },

  "styles: muted links, foreground page, 14px separator icon, 36px ellipsis, flex row": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const nav = document.querySelector('[data-demo="ellipsis-for-hidden-levels"]');
      const cs = (sel) => getComputedStyle(nav.querySelector(sel));
      return {
        listDisplay: cs('[data-slot="breadcrumb-list"]').display,
        listColor: cs('[data-slot="breadcrumb-list"]').color,
        fontSize: cs('[data-slot="breadcrumb-list"]').fontSize,
        linkColor: cs('[data-slot="breadcrumb-link"]').color,
        pageColor: cs('[data-slot="breadcrumb-page"]').color,
        body: getComputedStyle(document.body).color,
        sepSvg: nav.querySelector('[data-slot="breadcrumb-separator"] svg').getBoundingClientRect().width,
        ellipsis: nav.querySelector('[data-slot="breadcrumb-ellipsis"]').getBoundingClientRect().width,
        ellipsisSvg: nav.querySelector('[data-slot="breadcrumb-ellipsis"] svg').getBoundingClientRect().width,
        decoration: cs('[data-slot="breadcrumb-link"]').textDecorationLine,
        bullets: cs('[data-slot="breadcrumb-list"]').listStyleType,
      };
    });
    assert.equal(s.listDisplay, "flex");
    assert.equal(s.fontSize, "14px");
    assert.equal(s.linkColor, s.listColor, "links inherit the muted colour");
    assert.notEqual(s.pageColor, s.listColor, "the current page is foreground");
    assert.equal(s.pageColor, s.body);
    assert.equal(s.sepSvg, 14);
    assert.equal(s.ellipsis, 36);
    assert.equal(s.ellipsisSvg, 16);
    assert.equal(s.decoration, "none");
    assert.equal(s.bullets, "none");
  },

  "items sit on one centre line": async ({ page, assert }) => {
    const centres = await page.eval(() =>
      [...document.querySelectorAll('[data-demo="ellipsis-for-hidden-levels"] [data-slot="breadcrumb-list"] > li')].map((li) => {
        const r = li.getBoundingClientRect();
        return r.top + r.height / 2;
      })
    );
    for (const c of centres) assert.near(c, centres[0], 1);
  },

  "link hover turns foreground": async ({ page, assert }) => {
    const sel = '[data-demo="ellipsis-for-hidden-levels"] [data-slot="breadcrumb-link"]';
    const before = await style(page, sel, "color");
    await page.hover(sel);
    await page.settle();
    await new Promise((r) => setTimeout(r, 200));
    const after = await style(page, sel, "color");
    assert.notEqual(after, before);
    assert.equal(after, await page.eval(() => getComputedStyle(document.body).color));
  },

  "custom separator replaces the chevron": async ({ page, assert }) => {
    const icons = await page.eval(() => [...document.querySelectorAll('#crumbs-slash [data-slot="breadcrumb-separator"] svg')].map((s) => s.getAttribute("class")));
    assert.equal(icons.length, 2);
    assert.ok(icons.every((c) => c.includes("lucide-slash")), icons.join());
  },

  "ellipsis dropdown opens a menu": async ({ page, assert }) => {
    await page.click("#trigger-crumb-more");
    await page.until(() => document.getElementById("menu-crumb-more").matches(":popover-open"));
    await page.settle();
    assert.equal(await isShown(page, "#menu-crumb-more"), true);
    assert.equal(await attr(page, "#trigger-crumb-more", "aria-expanded"), "true");
    const t = await rect(page, "#trigger-crumb-more");
    const m = await rect(page, "#menu-crumb-more");
    assert.near(m.left, t.left, 1);
    await page.press("Escape");
    await page.until(() => !document.getElementById("menu-crumb-more").matches(":popover-open"));
  },

  "asChild link keeps the breadcrumb slot on a button-styled link": async ({ page, assert }) => {
    const a = await page.eval(() => {
      const el = document.querySelector('[data-demo="link-as-child-a-button-rendered-as-a-link"] a');
      return [el.dataset.slot, el.classList.contains("cn-button"), el.classList.contains("cn-breadcrumb-link")];
    });
    assert.deepEqual(a, ["breadcrumb-link", true, true]);
  },
};
