// Table: markup, container scroll, metrics, row hover/selected, footer, caption, composition.
export default {
  "a container div wraps the table; every part has its data-slot": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const t = document.getElementById("table-invoices");
      return {
        container: [t.parentElement.dataset.slot, getComputedStyle(t.parentElement).overflowX],
        slots: [...new Set([...t.querySelectorAll("[data-slot]")].map((e) => e.tagName.toLowerCase() + ":" + e.dataset.slot))],
      };
    });
    assert.deepEqual(m.container, ["table-container", "auto"]);
    assert.deepEqual(m.slots, ["caption:table-caption", "thead:table-header", "tr:table-row", "th:table-head", "tbody:table-body", "td:table-cell", "tfoot:table-footer"]);
  },

  "head cells are 40px high, body cells p-2, rows separated by a border except the last": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const t = document.getElementById("table-invoices");
      const rows = [...t.querySelectorAll("tbody tr")];
      return {
        th: t.querySelector("th").getBoundingClientRect().height,
        pad: getComputedStyle(t.querySelector("td")).padding,
        first: getComputedStyle(rows[0]).borderBottomWidth,
        last: getComputedStyle(rows[rows.length - 1]).borderBottomWidth,
        headRow: getComputedStyle(t.querySelector("thead tr")).borderBottomWidth,
      };
    });
    assert.equal(m.th, 40);
    assert.equal(m.pad, "8px");
    assert.deepEqual([m.first, m.last, m.headRow], ["1px", "0px", "1px"]);
  },

  "the caption sits below the table; the footer is muted and medium": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const t = document.getElementById("table-invoices");
      const f = t.querySelector("tfoot");
      return { below: t.querySelector("caption").getBoundingClientRect().top >= f.getBoundingClientRect().bottom, bg: getComputedStyle(f).backgroundColor, weight: getComputedStyle(f).fontWeight };
    });
    assert.ok(m.below);
    assert.notEqual(m.bg, "rgba(0, 0, 0, 0)");
    assert.equal(m.weight, "500");
  },

  "rows tint on hover; a selected row has data-state=selected and the muted background": async ({ page, assert }) => {
    const sel = "#table-row-m5gr84i9";
    const before = await page.eval((s) => getComputedStyle(document.querySelector(s)).backgroundColor, sel);
    await page.hover(sel + " td:nth-child(3)");
    await page.settle();
    const hover = await page.eval((s) => getComputedStyle(document.querySelector(s)).backgroundColor, sel);
    assert.notEqual(hover, before);
    const s = await page.eval(() => { const r = document.getElementById("table-row-3u1reuv4"); return [r.dataset.state, getComputedStyle(r).backgroundColor]; });
    assert.equal(s[0], "selected");
    assert.notEqual(s[1], before);
  },

  "a row whose menu is open (aria-expanded inside) stays tinted": async ({ page, assert }) => {
    const before = await page.eval(() => getComputedStyle(document.getElementById("table-row-derv1ws0")).backgroundColor);
    await page.click("#table-actions-derv1ws0");
    await page.until(() => document.getElementById("table-actions-derv1ws0").getAttribute("aria-expanded") === "true");
    await page.mouse("mouseMoved", 2, 2);
    await page.settle();
    assert.notEqual(await page.eval(() => getComputedStyle(document.getElementById("table-row-derv1ws0")).backgroundColor), before);
    await page.press("Escape");
  },

  "a wide table scrolls inside its container": async ({ page, assert }) => {
    const m = await page.eval(() => { const c = document.getElementById("table-wide").parentElement; c.scrollLeft = 100; return [c.scrollWidth > c.clientWidth, c.scrollLeft, c.getAttribute("tabindex")]; });
    assert.deepEqual(m, [true, 100, "0"]);
  },

  "cells don't wrap": async ({ page, assert }) => {
    assert.equal(await page.eval(() => getComputedStyle(document.querySelector("#table-payments td")).whiteSpace), "nowrap");
  },
};
