// Chart: container + ChartStyle colours (light/dark), recharts class hooks, bar geometry, the
// hover / keyboard tooltip, line cursors and active dots, legend and tooltip content markup.
import { attr, focused, rect } from "./lib/dom.mjs";

const colorOf = (page, value) =>
  page.eval((v) => {
    const d = document.createElement("div");
    d.style.color = v;
    document.body.appendChild(d);
    const c = getComputedStyle(d).color;
    d.remove();
    return c;
  }, value);

async function hoverAt(page, chart, fx, fy = 0.5) {
  const p = await page.eval((c, x, y) => {
    const plot = document.querySelector(`${c} .cn-chart-plot`);
    plot.scrollIntoView({ block: "center" });
    const r = plot.getBoundingClientRect();
    return { x: r.left + r.width * x, y: r.top + r.height * y };
  }, chart, fx, fy);
  await page.mouse("mouseMoved", p.x, p.y);
  return p;
}
const tipText = (page, chart) => page.eval((c) => document.querySelector(`${c} .cn-chart-tooltip-wrapper`).innerText.replace(/\s+/g, " ").trim(), chart);
const tipHidden = (page, chart) => page.eval((c) => document.querySelector(`${c} .cn-chart-tooltip-wrapper`).hidden, chart);

export default {
  "container markup: data-slot, data-chart and a ChartStyle with --color-<key>": async ({ page, assert }) => {
    assert.equal(await attr(page, "#chart-bar", "data-slot"), "chart");
    assert.equal(await attr(page, "#chart-bar", "data-chart"), "chart-bar");
    const css = await page.eval(() => document.querySelector("#chart-bar > style").textContent);
    assert.match(css, /\[data-chart=chart-bar\] \{\n {2}--color-desktop: #2563eb;\n {2}--color-mobile: #60a5fa;/);
    assert.match(css, /\.dark \[data-chart=chart-bar\] \{\n {2}--color-desktop: #2563eb;\n {2}--color-mobile: #93c5fd;/);
    const ratio = await page.eval(() => { const r = document.getElementById("chart-bar").getBoundingClientRect(); return r.width / r.height; });
    assert.near(ratio, 16 / 9, 0.02, "aspect-video");
  },

  "bars use the config colours (theme colour in dark) and heights follow the values": async ({ page, assert, theme }) => {
    const fills = await page.eval(() => {
      const g = (k) => getComputedStyle(document.querySelector(`#chart-bar .recharts-bar[data-key=${k}] rect`)).fill;
      return { desktop: g("desktop"), mobile: g("mobile") };
    });
    assert.equal(fills.desktop, await colorOf(page, "#2563eb"));
    assert.equal(fills.mobile, await colorOf(page, theme === "dark" ? "#93c5fd" : "#60a5fa"));
    const h = await page.eval(() => [...document.querySelectorAll("#chart-bar .recharts-bar[data-key=desktop] rect")].map((r) => r.getBoundingClientRect().height));
    assert.near(h[1] / h[0], 305 / 186, 0.02);
    const rx = await attr(page, "#chart-bar .recharts-bar rect", "rx");
    assert.equal(rx, "4");
    const stackRx = await attr(page, "#chart-bar-stacked .recharts-bar rect", "rx");
    assert.equal(stackRx, "0");
  },

  "shadcn's container rules restyle recharts' defaults (tick fill, grid stroke)": async ({ page, assert }) => {
    const s = await page.eval(() => ({
      tick: getComputedStyle(document.querySelector("#chart-bar .recharts-cartesian-axis-tick text")).fill,
      grid: getComputedStyle(document.querySelector("#chart-bar .recharts-cartesian-grid line")).stroke,
      tickText: [...document.querySelectorAll("#chart-bar .xAxis text")].map((t) => t.textContent),
    }));
    assert.equal(s.tick, await colorOf(page, "var(--muted-foreground)"));
    assert.notEqual(s.grid, "rgb(204, 204, 204)", "not recharts' #ccc");
    assert.deepEqual(s.tickText, ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], "tickFormatter slice(0, 3)");
  },

  "hover: cursor band, tooltip with label and values beside the pointer; leaving hides it": async ({ page, assert }) => {
    const p = await hoverAt(page, "#chart-bar", 0.25);
    await page.until(() => !document.querySelector("#chart-bar .cn-chart-tooltip-wrapper").hidden);
    assert.equal(await tipText(page, "#chart-bar"), "February Desktop 305 Mobile 200");
    assert.equal(await attr(page, '#chart-bar .recharts-tooltip-cursor[data-index="1"]', "visibility"), "visible");
    assert.equal(await attr(page, '#chart-bar .recharts-tooltip-cursor[data-index="0"]', "visibility"), "hidden");
    const cursorFill = await page.eval(() => getComputedStyle(document.querySelector('#chart-bar .recharts-tooltip-cursor[data-index="1"]')).fill);
    assert.equal(cursorFill, await colorOf(page, "var(--muted)"));
    await page.settle();
    const t = await rect(page, "#chart-bar .cn-chart-tooltip");
    assert.near(t.left, p.x + 10, 1.5);
    assert.near(t.top, p.y + 10, 1.5);
    const ind = await page.eval(() => getComputedStyle(document.querySelector("#chart-bar .cn-chart-tooltip-indicator")).backgroundColor);
    assert.equal(ind, await colorOf(page, "#2563eb"), "indicator colour from ChartStyle");
    await page.mouse("mouseMoved", 2, 2);
    await page.until(() => document.querySelector("#chart-bar .cn-chart-tooltip-wrapper").hidden, { message: "tooltip stayed" });
    assert.equal(await attr(page, '#chart-bar .recharts-tooltip-cursor[data-index="1"]', "visibility"), "hidden");
  },

  "tooltip flips to the left of the pointer near the right edge": async ({ page, assert }) => {
    const p = await hoverAt(page, "#chart-bar", 0.98);
    await page.until(() => !document.querySelector("#chart-bar .cn-chart-tooltip-wrapper").hidden);
    await page.settle();
    const t = await rect(page, "#chart-bar .cn-chart-tooltip");
    assert.near(t.right, p.x - 10, 1.5);
    assert.match(await tipText(page, "#chart-bar"), /^June/);
  },

  "keyboard: focus, arrows move between categories, Home/End, Escape and blur hide": async ({ page, assert }) => {
    await page.eval(() => document.querySelector("#chart-bar .cn-chart-wrapper").focus());
    assert.equal(await attr(page, "#chart-bar .cn-chart-wrapper", "role"), "group");
    assert.equal(await attr(page, "#chart-bar .cn-chart-wrapper", "aria-label"), "Visitors per month, desktop and mobile");
    await page.press("ArrowRight");
    assert.match(await tipText(page, "#chart-bar"), /^January Desktop 186/);
    await page.press("ArrowRight");
    assert.match(await tipText(page, "#chart-bar"), /^February/);
    await page.press("End");
    assert.match(await tipText(page, "#chart-bar"), /^June/);
    await page.press("ArrowRight");
    assert.match(await tipText(page, "#chart-bar"), /^June/, "no wrap");
    await page.press("Home");
    assert.match(await tipText(page, "#chart-bar"), /^January/);
    await page.press("Escape");
    assert.equal(await tipHidden(page, "#chart-bar"), true);
    await page.press("ArrowLeft");
    assert.equal(await tipHidden(page, "#chart-bar"), false);
    await page.press("Tab");
    assert.notEqual(await focused(page), "body");
    assert.equal(await tipHidden(page, "#chart-bar"), true, "blur hides");
  },

  "castanet:value-change reports the active index": async ({ page, assert }) => {
    const got = await page.eval(async () => {
      const w = document.querySelector("#chart-bar .cn-chart-wrapper");
      const seen = [];
      w.addEventListener("castanet:value-change", (e) => seen.push(e.detail.index));
      w.focus();
      w.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      w.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      w.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return seen;
    });
    assert.deepEqual(got, [0, 1, -1]);
  },

  "line chart: point scale, cursor line and active dots at the hovered category": async ({ page, assert }) => {
    await hoverAt(page, "#chart-line-multi", 0.58);
    await page.until(() => !document.querySelector("#chart-line-multi .cn-chart-tooltip-wrapper").hidden);
    assert.match(await tipText(page, "#chart-line-multi"), /^April Desktop 73 Mobile 190/);
    const s = await page.eval(() => {
      const plot = document.querySelector("#chart-line-multi .cn-chart-plot").getBoundingClientRect();
      const cur = document.querySelector('#chart-line-multi .recharts-tooltip-cursor[data-index="3"]').getBoundingClientRect();
      const dots = [...document.querySelectorAll('#chart-line-multi .recharts-active-dot[data-index="3"]')].map((d) => d.getAttribute("visibility"));
      const stroke = getComputedStyle(document.querySelector('#chart-line-multi .recharts-tooltip-cursor[data-index="3"]')).stroke;
      const dotStroke = getComputedStyle(document.querySelector("#chart-line-multi .recharts-active-dot")).stroke;
      return { x: cur.left - plot.left, w: plot.width, dots, stroke, dotStroke };
    });
    assert.near(s.x, s.w * 0.6, 1.5, "April is at 3/5 of a point scale");
    assert.deepEqual(s.dots, ["visible", "visible"]);
    assert.equal(s.stroke, await colorOf(page, "var(--border)"));
    assert.equal(s.dotStroke, "rgba(0, 0, 0, 0)", "white dot strokes become transparent");
  },

  "line paths: non-scaling strokes in the config colour; curves differ": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const d = (id) => document.querySelector(`${id} .recharts-line-curve`).getAttribute("d");
      const p = document.querySelector("#chart-line-natural .recharts-line-curve");
      return { linear: d("#chart-line-linear"), natural: d("#chart-line-natural"), step: d("#chart-line-step"), mono: d("#chart-line-monotone"), ve: p.getAttribute("vector-effect"), w: getComputedStyle(p).strokeWidth };
    });
    assert.match(s.linear, /^M0,[\d.]+L200,/);
    assert.match(s.natural, /^M0,[\d.]+C/);
    assert.match(s.mono, /^M0,[\d.]+C/);
    assert.notEqual(s.natural, s.mono);
    assert.match(s.step, /^M0,[\d.]+H100V/);
    assert.equal(s.ve, "non-scaling-stroke");
    assert.equal(s.w, "2px");
  },

  "legend: one item per series with its swatch colour; top/bottom padding": async ({ page, assert }) => {
    const items = await page.eval(() => [...document.querySelectorAll("#chart-bar .cn-chart-legend-item")].map((i) => [i.textContent, getComputedStyle(i.querySelector(".cn-chart-legend-swatch")).backgroundColor]));
    assert.deepEqual(items.map((i) => i[0]), ["Desktop", "Mobile"]);
    assert.equal(items[0][1], await colorOf(page, "#2563eb"));
    const pad = await page.eval(() => [getComputedStyle(document.getElementById("legend-bottom")).paddingTop, getComputedStyle(document.getElementById("legend-top")).paddingBottom]);
    assert.deepEqual(pad, ["12px", "12px"]);
  },

  "tooltip content: indicators, nested label for a single non-dot item, hideLabel / hideIndicator": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const box = (id) => document.getElementById(id).querySelector(".cn-chart-tooltip-indicator")?.getBoundingClientRect();
      const dot = box("tooltip-dot");
      const line = box("tooltip-line");
      const dashed = getComputedStyle(document.querySelector("#tooltip-dashed .cn-chart-tooltip-indicator"));
      return {
        dot: [dot.width, dot.height],
        lineW: line.width,
        dashed: [dashed.borderTopStyle, dashed.backgroundColor],
        nestedTop: !!document.querySelector("#tooltip-nested > .cn-chart-tooltip-label"),
        nestedInner: !!document.querySelector("#tooltip-nested .cn-chart-tooltip-names > .cn-chart-tooltip-label"),
        noLabel: !document.querySelector("#tooltip-no-label .cn-chart-tooltip-label"),
        noIndicator: !document.querySelector("#tooltip-no-indicator .cn-chart-tooltip-indicator"),
        value: getComputedStyle(document.querySelector("#tooltip-dot .cn-chart-tooltip-value")).fontVariantNumeric,
      };
    });
    assert.deepEqual(s.dot, [10, 10]);
    assert.equal(s.lineW, 4);
    assert.deepEqual(s.dashed, ["dashed", "rgba(0, 0, 0, 0)"], "dashed border, transparent fill");
    assert.equal(s.nestedTop, false);
    assert.equal(s.nestedInner, true);
    assert.equal(s.noLabel, true);
    assert.equal(s.noIndicator, true);
    assert.equal(s.value, "tabular-nums");
  },

  "y axis and the screen-reader data table": async ({ page, assert }) => {
    const ticks = await page.eval(() => [...document.querySelectorAll("#chart-bar-axis .yAxis text")].map((t) => t.textContent));
    assert.deepEqual(ticks, ["0", "100", "200", "300", "400"]);
    const rows = await page.eval(() => [...document.querySelectorAll("#chart-bar table.sr-only tbody tr")].map((r) => r.textContent));
    assert.equal(rows[0], "January18680");
    assert.equal(rows.length, 6);
  },
};
