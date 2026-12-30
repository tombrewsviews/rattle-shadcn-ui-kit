// Layout (Castanet extra): the Toolbar alignment rule, and that the checker catches violations.
import { checkAlignment } from "./lib/alignment.mjs";
import { rect } from "./lib/dom.mjs";

export default {
  "the checker covers the tricky rows": async ({ page, assert }) => {
    const r = await checkAlignment(page);
    assert.deepEqual(r.problems, []);
    assert.ok(r.rows >= 7, `checked ${r.rows} rows`);
  },

  "the checker catches a label-over-control field in a centred Inline": async ({ page, assert }) => {
    await page.eval(() => {
      const bad = document.createElement("div");
      bad.innerHTML =
        '<div data-slot="inline" data-align="center" class="cn-inline" data-gap="2" id="bad-row">' +
        '<div role="group" data-slot="field" data-orientation="vertical" class="cn-field group/field" style="width:12rem">' +
        '<label data-slot="field-label" class="cn-label cn-field-label">Name</label>' +
        '<input data-slot="input" class="cn-input"></div>' +
        '<button data-slot="button" data-variant="default" data-size="sm" class="cn-button">Go</button></div>';
      document.querySelector(".demo-main").append(bad);
    });
    const r = await checkAlignment(page);
    assert.ok(r.problems.some((p) => p.includes("#bad-row") && p.includes("tall")), `height mismatch reported: ${JSON.stringify(r)}`);
    assert.ok(r.problems.some((p) => p.includes("#bad-row") && p.includes("centre")), "centre mismatch reported");
  },

  "a bare input in a toolbar leaves room for the rest of the row": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const row = document.createElement("div");
      row.innerHTML =
        '<div data-slot="toolbar" class="cn-toolbar" data-gap="3" data-size="default" id="bare-row">' +
        '<input data-slot="input" class="cn-input" id="bare-in">' +
        '<button type="button" data-slot="button" data-variant="default" data-size="default" class="cn-button" id="bare-go">Go</button></div>';
      document.querySelector(".demo-main").append(row);
      const a = document.getElementById("bare-in").getBoundingClientRect();
      const b = document.getElementById("bare-go").getBoundingClientRect();
      return { a: a.top, b: b.top };
    });
    assert.equal(r.a, r.b, "input and button on one line");
  },

  "the checker catches a stray item in a row that cannot wrap": async ({ page, assert }) => {
    await page.eval(() => {
      const bad = document.createElement("div");
      bad.innerHTML =
        '<div id="stray-row" style="display:flex;flex-wrap:nowrap;gap:8px;align-items:flex-start">' +
        '<input data-slot="input" class="cn-input" style="width:10rem">' +
        '<button type="button" data-slot="button" data-variant="default" data-size="default" class="cn-button" style="margin-top:60px">A</button>' +
        '<button type="button" data-slot="button" data-variant="default" data-size="default" class="cn-button">B</button></div>';
      document.querySelector(".demo-main").append(bad);
    });
    const r = await checkAlignment(page);
    assert.ok(r.problems.some((p) => p.includes("#stray-row") && p.includes("centre")), `stray item reported: ${JSON.stringify(r)}`);
  },

  "an error or description never moves a control": async ({ page, assert }) => {
    const email = await rect(page, "#t-email");
    const name = await rect(page, "#t-name");
    const code = await rect(page, "#t-code");
    assert.equal(email.top, name.top);
    assert.equal(code.top, name.top);
    const err = await rect(page, "#t-email-err");
    const row = await rect(page, "#row-errors");
    assert.ok(err.top >= email.bottom, "error hangs under its control");
    assert.ok(err.bottom <= row.bottom + 0.5, "the toolbar reserves room for it");
  },

  "toolbar size sm makes 32px controls": async ({ page, assert }) => {
    const h = await page.eval(() => [...document.querySelectorAll("#row-sm input:not([type=checkbox]), #row-sm button, #row-sm select, #row-sm [data-slot=native-select-wrapper]")].map((e) => e.getBoundingClientRect().height));
    assert.ok(h.length >= 6);
    assert.ok(h.every((x) => x === 32), `heights ${h}`);
    // The native select's text fits: its sm padding is py-1, not the default py-2.
    const sel = await page.eval(() => [...document.querySelectorAll("#row-sm select")].map((e) => {
      const cs = getComputedStyle(e);
      return [cs.paddingTop, cs.paddingBottom, e.scrollHeight <= e.clientHeight];
    }));
    assert.ok(sel.length >= 1);
    for (const s of sel) assert.deepEqual(s, ["4px", "4px", true]);
  },

  "rows stay aligned when they wrap": async ({ page, assert }) => {
    await page.send("Emulation.setDeviceMetricsOverride", { width: 640, height: 900, deviceScaleFactor: 1, mobile: false });
    await page.settle();
    const wrapped = await page.eval(() => {
      const row = document.getElementById("row-dates");
      const tops = [...row.children].map((c) => Math.round(c.getBoundingClientRect().bottom));
      return new Set(tops).size > 1;
    });
    assert.ok(wrapped, "the dates row wraps at 640px");
    const r = await checkAlignment(page);
    assert.deepEqual(r.problems, []);
  },

  "a native select in a toolbar grows into the free space, as an input does": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const w = document.getElementById("t-ns-status").closest("[data-slot=native-select-wrapper]");
      const sel = document.getElementById("t-ns-status").getBoundingClientRect();
      return { grow: getComputedStyle(w).flexGrow, wrapper: w.getBoundingClientRect().width, select: sel.width };
    });
    assert.equal(r.grow, "1");
    assert.ok(r.wrapper > 300, `wrapper ${r.wrapper}px wide`);
    assert.near(r.select, r.wrapper, 0.5, "the select fills its wrapper");
  },
};
