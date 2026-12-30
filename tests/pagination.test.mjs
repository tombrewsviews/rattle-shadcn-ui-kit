// Pagination: markup/ARIA, button styling of links (ghost vs outline active, icon vs default
// size), previous/next labels, ellipsis, disabled links (Castanet extra).
import { attr, rect, style } from "./lib/dom.mjs";

export default {
  "markup: nav > ul > li, aria-current on the active page": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const nav = document.getElementById("pager-demo");
      return {
        role: nav.getAttribute("role"),
        label: nav.getAttribute("aria-label"),
        ul: nav.firstElementChild.tagName + ":" + nav.firstElementChild.dataset.slot,
        items: [...nav.querySelectorAll("ul > li")].map((li) => li.dataset.slot),
        current: [...nav.querySelectorAll('[aria-current="page"]')].map((a) => a.textContent),
        active: [...nav.querySelectorAll('[data-active="true"]')].map((a) => a.id),
      };
    });
    assert.equal(m.role, "navigation");
    assert.equal(m.label, "pagination");
    assert.equal(m.ul, "UL:pagination-content");
    assert.equal(m.items.length, 6);
    assert.ok(m.items.every((s) => s === "pagination-item"));
    assert.deepEqual(m.current, ["2"]);
    assert.deepEqual(m.active, ["pager-2"]);
    assert.equal(await attr(page, "#pager-prev", "aria-label"), "Go to previous page");
    assert.equal(await attr(page, "#pager-next", "aria-label"), "Go to next page");
    assert.equal(await attr(page, "#pager-ellipsis", "aria-hidden"), "true");
    assert.equal(await page.eval(() => document.querySelector("#pager-ellipsis .sr-only").textContent), "More pages");
  },

  "links look like buttons: 36px icon squares, outline when active, ghost otherwise": async ({ page, assert }) => {
    const one = await rect(page, "#pager-1");
    const two = await rect(page, "#pager-2");
    assert.equal(one.width, 36);
    assert.equal(one.height, 36);
    assert.equal(two.width, 36);
    assert.equal(await attr(page, "#pager-1", "data-variant"), "ghost");
    assert.equal(await attr(page, "#pager-2", "data-variant"), "outline");
    assert.equal(await style(page, "#pager-1", "border-top-width"), "0px");
    assert.equal(await style(page, "#pager-2", "border-top-width"), "1px");
    assert.notEqual(await style(page, "#pager-2", "box-shadow"), "none", "outline has shadow-xs");
    assert.equal(await style(page, "#pager-1", "text-decoration-line"), "none");
  },

  "previous/next: default height, chevrons, gap-1, upstream padding (10px on the chevron side from sm), labels shown from sm": async ({ page, assert }) => {
    const p = await page.eval(() => {
      const el = document.getElementById("pager-prev");
      const cs = getComputedStyle(el);
      const svg = el.querySelector("svg");
      const label = el.querySelector(".cn-pagination-label");
      return {
        h: el.getBoundingClientRect().height,
        gap: cs.columnGap,
        pl: cs.paddingLeft,
        pr: cs.paddingRight,
        first: el.firstElementChild.tagName.toLowerCase(),
        svg: svg.getBoundingClientRect().width,
        label: label.textContent,
        labelDisplay: getComputedStyle(label).display,
      };
    });
    assert.equal(p.h, 36);
    assert.equal(p.gap, "4px");
    // Upstream cascade (tailwind-merge keeps has-[>svg]:px-3): sm:pl-2.5 wins on the chevron side.
    assert.equal(p.pl, "10px");
    assert.equal(p.pr, "12px");
    const n = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("pager-next"));
      return [cs.paddingLeft, cs.paddingRight];
    });
    assert.deepEqual(n, ["12px", "10px"]);
    assert.equal(p.first, "svg");
    assert.equal(p.svg, 16);
    assert.equal(p.label, "Previous");
    assert.equal(p.labelDisplay, "block");
    assert.equal(await page.eval(() => document.getElementById("pager-next").lastElementChild.tagName.toLowerCase()), "svg");
  },

  "labels hide below the sm breakpoint": async ({ page, assert }) => {
    await page.send("Emulation.setDeviceMetricsOverride", { width: 600, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.settle();
    assert.equal(await page.eval(() => getComputedStyle(document.querySelector("#pager-prev .cn-pagination-label")).display), "none");
    const pad = await page.eval(() => ["pager-prev", "pager-next"].map((id) => {
      const cs = getComputedStyle(document.getElementById(id));
      return cs.paddingLeft + " " + cs.paddingRight;
    }));
    assert.deepEqual(pad, ["12px 12px", "12px 12px"], "has-[>svg]:px-3 below sm");
    assert.equal(await page.eval(() => document.querySelector("#pager-prev .cn-pagination-label").textContent), "Previous", "still in the markup");
  },

  "disabled previous/next: no href, aria-disabled, dimmed and not clickable": async ({ page, assert }) => {
    const d = await page.eval(() => {
      const el = document.querySelector('#pager-first [aria-label="Go to previous page"]');
      const cs = getComputedStyle(el);
      return [el.hasAttribute("href"), el.getAttribute("aria-disabled"), el.tabIndex, cs.opacity, cs.pointerEvents];
    });
    assert.deepEqual(d, [false, "true", -1, "0.5", "none"]);
    const n = await page.eval(() => document.querySelector('#pager-last [aria-label="Go to next page"]').getAttribute("aria-disabled"));
    assert.equal(n, "true");
  },

  "window of pages: ellipsis on both sides in the middle": async ({ page, assert }) => {
    const seq = await page.eval(() =>
      [...document.querySelectorAll("#pager-middle li > *")].map((el) => (el.dataset.slot === "pagination-ellipsis" ? "…" : el.querySelector(".cn-pagination-label") ? el.querySelector(".cn-pagination-label").textContent : el.textContent))
    );
    assert.deepEqual(seq, ["Previous", "1", "…", "4", "5", "6", "…", "10", "Next"]);
  },

  "items share one centre line; ellipsis is a 36px box": async ({ page, assert }) => {
    const r = await page.eval(() =>
      [...document.querySelectorAll("#pager-demo li > *")].map((el) => {
        const b = el.getBoundingClientRect();
        return { c: b.top + b.height / 2, h: b.height };
      })
    );
    for (const x of r) assert.near(x.c, r[0].c, 1);
    assert.equal((await rect(page, "#pager-ellipsis")).width, 36);
  },

  "hover on a ghost link shows the accent background": async ({ page, assert }) => {
    const before = await style(page, "#pager-1", "background-color");
    await page.hover("#pager-1");
    await new Promise((r) => setTimeout(r, 250));
    assert.notEqual(await style(page, "#pager-1", "background-color"), before);
  },
};
