// Calendar: server-rendered month grid + js/calendar.js (markup/ARIA, selection per mode, navigation,
// keyboard grid, dropdown captions, disabled days and bounds, forms, date picker popover, look).
import { attr, focused, rect, style } from "./lib/dom.mjs";

const day = (cal, iso) => `#${cal} .cn-calendar-day:not([data-outside]) > button[data-day="${iso}"]`;
const caption = (page, cal) =>
  page.eval((c) => [...document.querySelectorAll(`#${c} .cn-calendar-month-caption`)].map((e) => e.textContent.trim()).join(" | "), cal);
const selected = (page, cal) =>
  page.eval((c) => [...document.querySelectorAll(`#${c} td[aria-selected=true]:not([data-outside])`)].map((e) => e.dataset.day), cal);
const inputs = (page, cal) =>
  page.eval((c) => [...document.querySelectorAll(`#${c} input[type=hidden]`)].map((i) => `${i.name}=${i.value}`), cal);
const focusedDay = (page) => page.eval(() => document.activeElement?.getAttribute("data-day") || null);
const events = (page) =>
  page.eval(() => {
    window.__ev = [];
    for (const t of ["castanet:value-change", "castanet:month-change"])
      document.addEventListener(t, (e) => window.__ev.push([t.slice(9), e.target.id, JSON.stringify(e.detail)]));
  });

export default {
  "markup and ARIA: grid, weekday headers, day buttons, nav, caption": async ({ page, assert }) => {
    const c = "#cal-single";
    assert.equal(await attr(page, c, "data-slot"), "calendar");
    assert.equal(await attr(page, c, "data-mode"), "single");
    assert.equal(await attr(page, `${c} table`, "role"), "grid");
    assert.equal(await attr(page, `${c} table`, "aria-label"), "June 2025");
    assert.equal(await attr(page, `${c} .cn-calendar-caption-label`, "aria-live"), "polite");
    assert.equal(await attr(page, `${c} thead`, "aria-hidden"), "true");
    const heads = await page.eval(() => [...document.querySelectorAll("#cal-single th")].map((t) => `${t.textContent}:${t.getAttribute("aria-label")}`));
    assert.deepEqual(heads.slice(0, 2), ["Su:Sunday", "Mo:Monday"]);
    assert.equal(heads.length, 7);
    const b = day("cal-single", "2025-06-12");
    assert.equal(await attr(page, b, "aria-label"), "Thursday, June 12th, 2025, selected");
    assert.equal(await attr(page, b, "data-selected-single"), "true");
    assert.equal(await attr(page, b, "tabindex"), "0", "the selected day is the tab stop");
    assert.equal(await attr(page, `${c} td[data-day="2025-06-12"]`, "aria-selected"), "true");
    assert.equal(await attr(page, `${c} td[data-day="2025-06-12"]`, "role"), "gridcell");
    assert.equal(await attr(page, day("cal-single", "2025-06-10"), "aria-label"), "Today, Tuesday, June 10th, 2025");
    assert.equal(await attr(page, `${c} td[data-day="2025-06-10"]`, "data-today"), "true");
    assert.equal(await page.eval(() => document.querySelectorAll('#cal-single .cn-calendar-day-button[tabindex="0"]').length), 1);
    assert.equal(await attr(page, `${c} td[data-day="2025-07-01"]`, "data-outside"), "true");
    assert.equal(await attr(page, `${c} .cn-calendar-button-previous`, "aria-label"), "Go to the Previous Month");
    assert.equal(await attr(page, `${c} .cn-calendar-button-next`, "aria-label"), "Go to the Next Month");
    assert.deepEqual(await inputs(page, "cal-single"), ["date=2025-06-12"]);
    // Nothing selected: today holds the tab stop.
    assert.equal(await attr(page, day("cal-empty", "2025-06-10"), "tabindex"), "0");
    // Range / multiple grids are multiselectable.
    assert.equal(await attr(page, "#cal-range table", "aria-multiselectable"), "true");
    assert.equal(await attr(page, "#cal-single table", "aria-multiselectable"), null);
  },

  "look: cell size, selected and today colours, outside days muted": async ({ page, assert }) => {
    const r = await rect(page, day("cal-single", "2025-06-12"));
    assert.near(r.width, 32, 0.5, "--cell-size is 2rem");
    assert.near(r.height, 32, 0.5);
    const bg = (s) => style(page, s, "background-color");
    const primary = await page.eval(() => getComputedStyle(document.querySelector("#cal-single")).getPropertyValue("--primary"));
    assert.ok(primary, "theme variables present");
    assert.notEqual(await bg(day("cal-single", "2025-06-12")), "rgba(0, 0, 0, 0)", "selected day is filled");
    assert.notEqual(await bg('#cal-single td[data-day="2025-06-10"]'), "rgba(0, 0, 0, 0)", "today cell is accented");
    const colors = await page.eval(() => [
      getComputedStyle(document.querySelector('#cal-single td[data-day="2025-07-01"]')).color,
      getComputedStyle(document.querySelector('#cal-single td[data-day="2025-06-03"]')).color,
    ]);
    assert.notEqual(colors[0], colors[1], "outside days are muted");
    // Rows: 32px cells + mt-2.
    const a = await rect(page, day("cal-single", "2025-06-03"));
    const b2 = await rect(page, day("cal-single", "2025-06-10"));
    assert.near(b2.top - a.top, 40, 0.5);
    assert.near(b2.left, a.left, 0.5, "columns line up");
    // Weekday headers are centred over their columns.
    const th = await rect(page, "#cal-single th:nth-child(3)");
    assert.near(th.left + th.width / 2, a.left + a.width / 2, 1);
    // Hidden outside days keep their space.
    assert.equal(await page.eval(() => document.querySelector('#cal-no-outside td[data-day="2025-07-01"]').children.length), 0);
    assert.equal(await style(page, '#cal-no-outside td[data-day="2025-07-01"]', "visibility"), "hidden");
  },

  "single: click selects, click again unselects; hidden input and event": async ({ page, assert }) => {
    await events(page);
    await page.click(day("cal-single", "2025-06-20"));
    assert.deepEqual(await selected(page, "cal-single"), ["2025-06-20"]);
    assert.deepEqual(await inputs(page, "cal-single"), ["date=2025-06-20"]);
    assert.equal(await focusedDay(page), "2025-06-20", "focus stays on the clicked day after re-render");
    assert.equal(await attr(page, day("cal-single", "2025-06-20"), "aria-label"), "Friday, June 20th, 2025, selected");
    await page.click(day("cal-single", "2025-06-20"));
    assert.deepEqual(await selected(page, "cal-single"), []);
    assert.deepEqual(await inputs(page, "cal-single"), ["date="]);
    assert.deepEqual(await page.eval(() => window.__ev), [
      ["value-change", "cal-single", '{"value":"2025-06-20"}'],
      ["value-change", "cal-single", '{"value":""}'],
    ]);
    // required: clicking the selected day keeps it.
    await page.click(day("cal-required", "2025-06-12"));
    assert.deepEqual(await selected(page, "cal-required"), ["2025-06-12"]);
  },

  "multiple: toggles each day": async ({ page, assert }) => {
    await page.click(day("cal-multiple", "2025-06-05"));
    await page.click(day("cal-multiple", "2025-06-03"));
    assert.deepEqual(await selected(page, "cal-multiple"), ["2025-06-04", "2025-06-05", "2025-06-17"]);
    assert.deepEqual(await inputs(page, "cal-multiple"), ["days=2025-06-04", "days=2025-06-05", "days=2025-06-17"]);
  },

  "range: start / middle / end states; clicks follow react-day-picker's addToRange": async ({ page, assert }) => {
    const td = (iso) => `#cal-range td[data-day="${iso}"]:not([data-outside])`;
    assert.equal(await attr(page, td("2025-06-09"), "data-range-start"), "true");
    assert.equal(await attr(page, td("2025-06-15"), "data-range-middle"), "true");
    assert.equal(await attr(page, td("2025-06-26"), "data-range-end"), "true");
    assert.equal(await attr(page, day("cal-range", "2025-06-15"), "data-range-middle"), "true");
    assert.equal(await attr(page, day("cal-range", "2025-06-26"), "data-range-end"), "true");
    assert.deepEqual(await inputs(page, "cal-range"), ["stay_from=2025-06-09", "stay_to=2025-06-26"]);
    // After the end: extends the end.
    await page.click(day("cal-range", "2025-07-03"));
    assert.deepEqual(await inputs(page, "cal-range"), ["stay_from=2025-06-09", "stay_to=2025-07-03"]);
    // Before the start: moves the start.
    await page.click(day("cal-range", "2025-06-02"));
    assert.deepEqual(await inputs(page, "cal-range"), ["stay_from=2025-06-02", "stay_to=2025-07-03"]);
    // On the end: collapses to that one day.
    await page.click(day("cal-range", "2025-07-03"));
    assert.deepEqual(await inputs(page, "cal-range"), ["stay_from=2025-07-03", "stay_to=2025-07-03"]);
    assert.equal(await attr(page, day("cal-range", "2025-07-03"), "data-range-start"), "true");
    assert.equal(await attr(page, day("cal-range", "2025-07-03"), "data-range-end"), "true");
    // On the only day again: clears.
    await page.click(day("cal-range", "2025-07-03"));
    assert.deepEqual(await inputs(page, "cal-range"), ["stay_from=", "stay_to="]);
    assert.deepEqual(await selected(page, "cal-range"), []);
  },

  "navigation: previous / next buttons re-render, keep focus, emit month-change": async ({ page, assert }) => {
    await events(page);
    await page.click("#cal-single .cn-calendar-button-next");
    assert.equal(await caption(page, "cal-single"), "July 2025");
    assert.equal(await attr(page, "#cal-single", "data-month"), "2025-07");
    assert.equal(await focused(page), "button:", "focus stays on the next button");
    assert.equal(await attr(page, "#cal-single table", "aria-label"), "July 2025");
    await page.click("#cal-single .cn-calendar-button-previous");
    await page.click("#cal-single .cn-calendar-button-previous");
    assert.equal(await caption(page, "cal-single"), "May 2025");
    assert.deepEqual(await selected(page, "cal-single"), []);
    await page.click("#cal-single .cn-calendar-button-next");
    assert.deepEqual(await selected(page, "cal-single"), ["2025-06-12"], "selection survives navigation");
    assert.deepEqual(
      (await page.eval(() => window.__ev)).map((e) => e[2]),
      ['{"month":"2025-07"}', '{"month":"2025-06"}', '{"month":"2025-05"}', '{"month":"2025-06"}'],
    );
    // Two months move together.
    await page.click("#cal-range .cn-calendar-button-next");
    assert.equal(await caption(page, "cal-range"), "July 2025 | August 2025");
  },

  "keyboard: arrows, Home/End, PageUp/PageDown (Shift = year), Enter/Space select": async ({ page, assert }) => {
    await page.eval(() => document.querySelector('#cal-single button[data-day="2025-06-12"]').focus());
    await page.press("ArrowRight");
    assert.equal(await focusedDay(page), "2025-06-13");
    assert.equal(await attr(page, day("cal-single", "2025-06-13"), "tabindex"), "0", "roving tab stop");
    assert.equal(await attr(page, day("cal-single", "2025-06-12"), "tabindex"), "-1");
    assert.equal(await attr(page, '#cal-single td[data-day="2025-06-13"]', "data-focused"), "true");
    await page.press("ArrowDown");
    assert.equal(await focusedDay(page), "2025-06-20");
    await page.press("ArrowLeft");
    await page.press("ArrowUp");
    assert.equal(await focusedDay(page), "2025-06-12");
    await page.press("Home");
    assert.equal(await focusedDay(page), "2025-06-08");
    await page.press("End");
    assert.equal(await focusedDay(page), "2025-06-14");
    await page.press("PageDown");
    assert.equal(await focusedDay(page), "2025-07-14");
    assert.equal(await caption(page, "cal-single"), "July 2025", "moving past the month navigates");
    await page.press("Shift+PageUp");
    assert.equal(await focusedDay(page), "2024-07-14");
    assert.equal(await caption(page, "cal-single"), "July 2024");
    await page.press("Shift+PageDown");
    await page.press("PageUp");
    await page.press("ArrowDown");
    await page.press("ArrowDown");
    await page.press("ArrowDown");
    assert.equal(await focusedDay(page), "2025-07-05");
    assert.equal(await caption(page, "cal-single"), "July 2025", "ArrowDown past the end goes to the next month");
    await page.press("Enter");
    assert.deepEqual(await selected(page, "cal-single"), ["2025-07-05"]);
    await page.press("ArrowLeft");
    await page.press(" ");
    assert.deepEqual(await selected(page, "cal-single"), ["2025-07-04"]);
  },

  "disabled: days skipped by the keyboard, clicks ignored; bounds stop navigation": async ({ page, assert }) => {
    const b = day("cal-disabled", "2025-06-14");
    assert.equal(await attr(page, b, "disabled"), "", "weekend disabled");
    assert.equal(await attr(page, '#cal-disabled td[data-day="2025-06-18"]', "data-disabled"), "true");
    await page.eval(() => document.querySelector('#cal-disabled button[data-day="2025-06-13"]').focus());
    await page.press("ArrowRight");
    assert.equal(await focusedDay(page), "2025-06-16", "skips Saturday and Sunday");
    await page.press("ArrowRight");
    await page.press("ArrowRight");
    assert.equal(await focusedDay(page), "2025-06-20", "skips June 18-19");
    await page.click(b);
    assert.deepEqual(await selected(page, "cal-disabled"), []);
    // Bounded: June-July only, days June 5 - July 20.
    assert.equal(await attr(page, "#cal-bounded .cn-calendar-button-previous", "disabled"), "");
    assert.equal(await attr(page, "#cal-bounded .cn-calendar-button-previous", "aria-disabled"), "true");
    await page.click("#cal-bounded .cn-calendar-button-next");
    assert.equal(await caption(page, "cal-bounded"), "July 2025");
    assert.equal(await attr(page, "#cal-bounded .cn-calendar-button-next", "disabled"), "");
    assert.equal(await attr(page, day("cal-bounded", "2025-07-21"), "disabled"), "");
    assert.equal(await attr(page, day("cal-bounded", "2025-07-20"), "disabled"), null);
    await page.eval(() => document.querySelector('#cal-bounded button[data-day="2025-07-20"]').focus());
    await page.press("PageDown");
    assert.equal(await focusedDay(page), "2025-07-20", "can't leave the last month");
    assert.equal(await style(page, "#cal-bounded .cn-calendar-button-next", "opacity"), "0.5");
  },

  "caption dropdowns: native selects change the month and year": async ({ page, assert }) => {
    const sel = (cal, kind) => `#${cal} select[data-calendar-dropdown=${kind}]`;
    assert.equal(await attr(page, sel("cal-dropdown", "month"), "aria-label"), "Choose the Month");
    assert.equal(await attr(page, sel("cal-dropdown", "year"), "aria-label"), "Choose the Year");
    const years = await page.eval(() => [...document.querySelectorAll("#cal-dropdown select[data-calendar-dropdown=year] option")].map((o) => o.value));
    assert.equal(years[0], "2020");
    assert.equal(years[years.length - 1], "2030");
    const change = (s, v) =>
      page.eval((q, val) => {
        const el = document.querySelector(q);
        el.value = val;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }, s, v);
    await change(sel("cal-dropdown", "month"), "9");
    assert.equal(await attr(page, "#cal-dropdown table", "aria-label"), "September 2025");
    assert.equal(await page.eval(() => document.activeElement.getAttribute("data-calendar-dropdown")), "month", "focus stays on the dropdown");
    await change(sel("cal-dropdown", "year"), "2028");
    assert.equal(await attr(page, "#cal-dropdown table", "aria-label"), "September 2028");
    assert.equal(await page.eval(() => document.querySelector("#cal-dropdown .cn-calendar-dropdown-root .cn-calendar-caption-label").textContent), "Sep");
    // Only one dropdown in the other layouts.
    assert.equal(await page.eval(() => document.querySelectorAll("#cal-dropdown-months select").length), 1);
    assert.equal(await page.eval(() => document.querySelectorAll("#cal-dropdown-years select").length), 1);
    await change(sel("cal-dropdown-years", "year"), "2021");
    assert.equal(await attr(page, "#cal-dropdown-years table", "aria-label"), "June 2021");
    // The dropdown look: a bordered box the height of a cell.
    const r = await rect(page, "#cal-dropdown .cn-calendar-dropdown-root");
    assert.near(r.height, 34, 1.5);
  },

  "options: week numbers, week start, fixed weeks": async ({ page, assert }) => {
    const heads = await page.eval(() => [...document.querySelectorAll("#cal-week-numbers th")].map((t) => t.textContent));
    assert.deepEqual(heads, ["", "Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]);
    const weeks = await page.eval(() => [...document.querySelectorAll("#cal-week-numbers .cn-calendar-week-number")].map((t) => t.textContent));
    assert.deepEqual(weeks, ["22", "23", "24", "25", "26", "27"]);
    assert.equal(await page.eval(() => document.querySelectorAll("#cal-fixed tbody tr").length), 6);
    assert.equal(await page.eval(() => document.querySelectorAll("#cal-empty tbody tr").length), 5);
    assert.equal(await attr(page, "#cal-outline .cn-calendar-button-next", "data-variant"), "outline");
    // After navigation the script renders the same options.
    await page.click("#cal-week-numbers .cn-calendar-button-next");
    const after = await page.eval(() => [...document.querySelectorAll("#cal-week-numbers .cn-calendar-week-number")].map((t) => t.textContent));
    assert.deepEqual(after, ["27", "28", "29", "30", "31"]);
    await page.click("#cal-outline .cn-calendar-button-next");
    assert.equal(await attr(page, "#cal-outline .cn-calendar-button-next", "data-variant"), "outline");
  },

  "the script re-renders the same markup as the server": async ({ page, assert }) => {
    const same = await page.eval(() => {
      const out = [];
      for (const cal of document.querySelectorAll("[data-slot=calendar]")) {
        const box = cal.querySelector(".cn-calendar-months");
        const before = box.innerHTML;
        // Round trip: next then previous returns to the server month.
        cal.querySelector("[data-calendar-nav='1']:not([disabled])")?.click();
        cal.querySelector("[data-calendar-nav='-1']:not([disabled])")?.click();
        const strip = (s) => s.replace(/ data-focused="true"/g, "").replace(/tabindex="0"/g, 'tabindex="-1"');
        if (strip(box.innerHTML) !== strip(before)) out.push(cal.id);
      }
      return out;
    });
    assert.deepEqual(same, [], "server and client markup differ");
  },

  "date picker: popover trigger shows the choice and closes on select": async ({ page, assert }) => {
    await page.click("#dp-single-trigger");
    await page.until(() => document.getElementById("dp-single-content").matches(":popover-open"), { message: "picker did not open" });
    await page.settle();
    const pad = await style(page, "#dp-single-content", "padding-top");
    assert.equal(pad, "0px", "PopoverContent p-0 around a calendar");
    await page.click(day("dp-single", "2025-06-18"));
    await page.until(() => !document.getElementById("dp-single-content").matches(":popover-open"), { message: "picker stayed open" });
    assert.equal(await page.eval(() => document.getElementById("dp-single-label").textContent), "June 18th, 2025");
    assert.equal(await focused(page), "#dp-single-trigger");
    assert.deepEqual(await inputs(page, "dp-single"), ["dob=2025-06-18"]);
    // Range: stays open until the range has two ends.
    assert.equal(await page.eval(() => document.getElementById("dp-range-label").textContent), "Jun 20, 2025 - Jun 24, 2025");
    await page.click("#dp-range-trigger");
    await page.until(() => document.getElementById("dp-range-content").matches(":popover-open"));
    await page.settle();
    await page.click(day("dp-range", "2025-06-24"));
    assert.equal(await page.eval(() => document.getElementById("dp-range-content").matches(":popover-open")), true, "collapsed to one day: stays open");
    assert.equal(await page.eval(() => document.getElementById("dp-range-label").textContent), "Jun 24, 2025");
    await page.click(day("dp-range", "2025-07-02"));
    await page.until(() => !document.getElementById("dp-range-content").matches(":popover-open"), { message: "range picker stayed open" });
    assert.equal(await page.eval(() => document.getElementById("dp-range-label").textContent), "Jun 24, 2025 - Jul 02, 2025");
  },
};
