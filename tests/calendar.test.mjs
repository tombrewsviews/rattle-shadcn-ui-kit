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

  "date picker with input: markup, addon shown by the script, input and calendar in sync": async ({ page, assert }) => {
    assert.equal(await attr(page, "#di-date-trigger", "aria-label"), "Select date");
    assert.equal(await attr(page, "#di-date-trigger", "data-size"), "icon-xs");
    assert.equal(await attr(page, "#di-date-trigger", "aria-haspopup"), "dialog");
    assert.equal(await page.eval(() => document.querySelector("#di-date-trigger").closest("[data-slot=input-group-addon]").hidden), false, "the script shows the addon");
    assert.equal(await attr(page, "#di-date", "data-castanet-date-input"), "", "the bound input gets the formatter");
    assert.equal(await attr(page, "#di-date", "inputmode"), "numeric");
    assert.equal(await attr(page, "#di-date-calendar", "data-input"), "di-date");
    assert.deepEqual(await selected(page, "di-date-calendar"), ["2025-06-01"], "the input's value is the selection");
    assert.equal(await attr(page, "#di-date-calendar", "data-month"), "2025-06");
    // Trigger inside the input, at its end (shadcn: absolute right-2, size-6).
    const ig = await rect(page, "#di-date-trigger");
    const group = await page.eval(() => { const r = document.querySelector("#di-date").closest("[data-slot=input-group]").getBoundingClientRect(); return { top: r.top, bottom: r.bottom, right: r.right, height: r.height }; });
    assert.near(group.height, 36, 0.5, "36px control");
    assert.near(ig.width, 24, 0.5);
    assert.near(ig.top + ig.height / 2, group.top + group.height / 2, 1, "button centred in the field");
    assert.ok(group.right - (ig.left + ig.width) < 10, "button at the end of the field");
  },

  "date picker with input: open, focus on the date, pick fills ISO and closes; Escape returns focus": async ({ page, assert }) => {
    await page.eval(() => {
      window.__di = [];
      const i = document.getElementById("di-date");
      for (const t of ["input", "change"]) i.addEventListener(t, () => window.__di.push(t + ":" + i.value));
    });
    await page.click("#di-date-trigger");
    await page.until(() => document.getElementById("di-date-content").matches(":popover-open"), { message: "picker did not open" });
    await page.settle();
    assert.equal(await focusedDay(page), "2025-06-01", "focus on the input's date");
    assert.equal(await style(page, "#di-date-content", "padding-top"), "0px");
    // Placed under the field, its end near the field's end (align end, alignOffset -8, sideOffset 10).
    const c = await rect(page, "#di-date-content");
    const g = await page.eval(() => { const r = document.querySelector("#di-date").closest("[data-slot=input-group]").getBoundingClientRect(); return { bottom: r.bottom, right: r.right }; });
    assert.ok(c.top > g.bottom && c.top - g.bottom < 8, `content just below the field (${c.top} vs ${g.bottom})`);
    assert.near(c.left + c.width, g.right, 4, "content end aligned with the field end");
    await page.click(day("di-date-calendar", "2025-06-18"));
    await page.until(() => !document.getElementById("di-date-content").matches(":popover-open"), { message: "picker stayed open" });
    assert.equal(await page.eval(() => document.getElementById("di-date").value), "2025-06-18");
    assert.deepEqual(await page.eval(() => window.__di), ["input:2025-06-18", "change:2025-06-18"]);
    assert.equal(await focused(page), "#di-date-trigger", "focus back on the trigger (Radix)");
    // Keyboard: ArrowDown in the input opens on the date; Escape closes back to the input.
    await page.eval(() => document.getElementById("di-date").focus());
    await page.press("ArrowDown");
    await page.until(() => document.getElementById("di-date-content").matches(":popover-open"), { message: "ArrowDown did not open" });
    await page.settle();
    assert.equal(await focusedDay(page), "2025-06-18");
    await page.press("ArrowRight");
    assert.equal(await focusedDay(page), "2025-06-19", "the grid keyboard works");
    await page.press("Escape");
    await page.until(() => !document.getElementById("di-date-content").matches(":popover-open"), { message: "Escape did not close" });
    assert.equal(await focused(page), "#di-date", "Escape returns focus to the input");
    assert.equal(await page.eval(() => document.getElementById("di-date").value), "2025-06-18", "Escape keeps the value");
    // Enter on a day picks it and focus comes back to the input.
    await page.press("ArrowDown");
    await page.until(() => document.getElementById("di-date-content").matches(":popover-open"));
    await page.settle();
    await page.press("ArrowDown");
    await page.press("Enter");
    await page.until(() => !document.getElementById("di-date-content").matches(":popover-open"));
    assert.equal(await page.eval(() => document.getElementById("di-date").value), "2025-06-25");
    assert.equal(await focused(page), "#di-date");
  },

  "date input: typing auto-dashes, normalises on change and moves the calendar": async ({ page, assert }) => {
    const val = () => page.eval(() => document.getElementById("di-date").value);
    await page.eval(() => { const i = document.getElementById("di-date"); i.value = ""; i.focus(); });
    await page.type("2027");
    assert.equal(await val(), "2027-", "dash after the year");
    await page.type("01");
    assert.equal(await val(), "2027-01-", "dash after the month");
    await page.type("05");
    assert.equal(await val(), "2027-01-05");
    assert.deepEqual(await selected(page, "di-date-calendar"), ["2027-01-05"], "typing selects");
    assert.equal(await attr(page, "#di-date-calendar", "data-month"), "2027-01", "and shows the month");
    // Backspace over a dash is not undone.
    await page.press("Backspace");
    await page.press("Backspace");
    await page.press("Backspace");
    assert.equal(await val(), "2027-01");
    // A separator typed by hand: "/" becomes "-", no double dash.
    await page.eval(() => { const i = document.getElementById("di-date"); i.value = ""; });
    await page.type("2027-1/5");
    assert.equal(await val(), "2027-1-5");
    await page.press("Tab");
    assert.equal(await val(), "2027-01-05", "2027-1-5 normalised on change");
    for (const [typed, want] of [["20270105", "2027-01-05"], ["2027.3.9", "2027-03-09"], ["  2027-12-31 ", "2027-12-31"]]) {
      await page.eval((t) => { const i = document.getElementById("di-date"); i.value = t; i.dispatchEvent(new Event("change", { bubbles: true })); }, typed);
      assert.equal(await val(), want, typed);
    }
    assert.deepEqual(await page.eval(() => Castanet.dateInput.parse("2024-02-29")), { iso: "2024-02-29", error: "" });
    assert.deepEqual(await page.eval(() => Castanet.dateInput.parse("")), { iso: "", error: "" });
    assert.equal(await page.eval(() => Castanet.dateInput.parse("2027-13-01").iso), null);
    assert.equal(await page.eval(() => Castanet.dateInput.parse("2027-13-01").error), "Enter a month from 01 to 12.");
    assert.equal(await page.eval(() => Castanet.dateInput.parse("2027-01-00").error), "Enter a day from 01 to 31.");
  },

  "date input: invalid and impossible dates show an inline FieldError, cleared when fixed": async ({ page, assert }) => {
    const set = (v) => page.eval((t) => { const i = document.getElementById("di-date"); i.value = t; i.dispatchEvent(new Event("change", { bubbles: true })); }, v);
    await set("2027-02-30");
    assert.equal(await attr(page, "#di-date", "aria-invalid"), "true");
    assert.equal(await attr(page, "#di-date", "data-castanet-date-input"), "");
    const err = await page.eval(() => {
      const i = document.getElementById("di-date");
      const e = document.getElementById(i.getAttribute("aria-describedby"));
      return e && { slot: e.dataset.slot, role: e.getAttribute("role"), text: e.textContent, inField: e.parentElement === i.closest("[data-slot=field]") };
    });
    assert.deepEqual(err, { slot: "field-error", role: "alert", text: "February 2027 has only 28 days.", inField: true });
    assert.equal(await page.eval(() => document.getElementById("di-date").closest("[data-slot=field]").getAttribute("data-invalid")), "true");
    assert.notEqual(await style(page, "[data-castanet-date-error]", "color"), await style(page, "#di-date", "color"), "destructive text");
    await set("next tuesday");
    assert.equal(await page.eval(() => document.querySelector("[data-castanet-date-error]").textContent), "Enter a date as YYYY-MM-DD.");
    assert.equal(await page.eval(() => document.querySelectorAll("[data-castanet-date-error]").length), 1, "one message, updated");
    // Typing a valid date clears it at once.
    await page.eval(() => { const i = document.getElementById("di-date"); i.value = ""; i.focus(); });
    await page.type("2027-02");
    assert.equal(await attr(page, "#di-date", "aria-invalid"), "true", "incomplete: message stays while typing");
    await page.type("-28");
    assert.equal(await attr(page, "#di-date", "aria-invalid"), null);
    assert.equal(await attr(page, "#di-date", "aria-describedby"), null);
    assert.equal(await page.eval(() => document.querySelectorAll("[data-castanet-date-error]").length), 0);
    assert.equal(await page.eval(() => document.getElementById("di-date").closest("[data-slot=field]").hasAttribute("data-invalid")), false);
    // Empty is valid (required is the form's business).
    await set("");
    assert.equal(await attr(page, "#di-date", "aria-invalid"), null);
  },

  "date input: min / max disable days and are checked": async ({ page, assert }) => {
    await page.click("#di-bounded-trigger");
    await page.until(() => document.getElementById("di-bounded-content").matches(":popover-open"));
    await page.settle();
    assert.equal(await attr(page, '#di-bounded-calendar td[data-day="2025-06-04"]', "data-disabled"), "true", "before min");
    assert.equal(await attr(page, '#di-bounded-calendar td[data-day="2025-06-05"]', "data-disabled"), null);
    assert.equal(await focusedDay(page), "2025-06-10", "today when nothing is chosen");
    await page.press("Escape");
    await page.until(() => !document.getElementById("di-bounded-content").matches(":popover-open"));
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.value = "2025-07-21"; i.dispatchEvent(new Event("change", { bubbles: true })); });
    assert.equal(await page.eval(() => document.querySelector("#di-bounded").closest("[data-slot=field]").querySelector("[data-castanet-date-error]").textContent), "Choose a date on or before 2025-07-20.");
    // Nothing chosen and today before min: the picker opens on min's month.
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.value = ""; i.setAttribute("min", "2025-09-03"); i.setAttribute("max", "2025-12-31"); i.dispatchEvent(new Event("change", { bubbles: true })); });
    await page.click("#di-bounded-trigger");
    await page.until(() => document.getElementById("di-bounded-content").matches(":popover-open"));
    await page.settle();
    assert.equal(await attr(page, "#di-bounded-calendar", "data-month"), "2025-09");
    assert.equal(await focusedDay(page), "2025-09-03", "first enabled day");
    await page.press("Escape");
    await page.until(() => !document.getElementById("di-bounded-content").matches(":popover-open"));
    // A live min (as an app sets for a "to" field): read on every render.
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.value = "2025-07-21"; i.setAttribute("min", "2025-06-05"); i.setAttribute("max", "2025-07-31"); i.dispatchEvent(new Event("change", { bubbles: true })); });
    assert.equal(await attr(page, "#di-bounded", "aria-invalid"), null);
  },

  "date input: submit normalises, and waits while a value is invalid": async ({ page, assert }) => {
    await page.eval(() => {
      window.__sub = [];
      document.getElementById("di-form").addEventListener("submit", (e) => { e.preventDefault(); window.__sub.push(new URLSearchParams(new FormData(e.target)).toString()); });
    });
    await page.eval(() => { document.getElementById("di-date").value = "2027-1-5"; document.getElementById("di-plain").value = "2027-02-31"; });
    await page.click("#di-submit");
    assert.deepEqual(await page.eval(() => window.__sub), [], "invalid: not submitted");
    assert.equal(await focused(page), "#di-plain", "first invalid focused");
    assert.equal(await page.eval(() => document.getElementById("di-date").value), "2027-01-05", "valid ones normalised");
    assert.equal(await attr(page, "#di-plain", "aria-invalid"), "true", "a formatter without a calendar works too");
    await page.eval(() => { document.getElementById("di-plain").value = "20270228"; });
    await page.click("#di-submit");
    assert.deepEqual(await page.eval(() => window.__sub), ["subscription=2027-01-05&bounded=&plain=2027-02-28"], "posts ISO");
  },

  "date input: typing selects only complete dates; an impossible one leaves nothing selected": async ({ page, assert }) => {
    const set = (v) => page.eval((t) => { const i = document.getElementById("di-date"); i.value = t; i.dispatchEvent(new Event("change", { bubbles: true })); }, v);
    await set("");
    assert.deepEqual(await selected(page, "di-date-calendar"), []);
    assert.equal(await attr(page, "#di-date", "maxlength"), "10", "no room past YYYY/MM/DD");
    await page.eval(() => document.getElementById("di-date").focus());
    await page.type("2027-02-3");
    assert.deepEqual(await selected(page, "di-date-calendar"), [], "2027-02-3 on the way is not a date yet");
    await page.type("0");
    assert.deepEqual(await selected(page, "di-date-calendar"), [], "2027-02-30 selects nothing");
    await page.press("Tab");
    assert.equal(await attr(page, "#di-date", "aria-invalid"), "true");
    assert.deepEqual(await selected(page, "di-date-calendar"), []);
    // A valid date, then an invalid one on change: the selection goes.
    await set("2027-02-14");
    assert.deepEqual(await selected(page, "di-date-calendar"), ["2027-02-14"]);
    await set("2027-02-31");
    assert.deepEqual(await selected(page, "di-date-calendar"), [], "invalid on change clears the selection");
    await set("");
  },

  "date input: a typed date outside min / max is not selected; opening lands on the bound, Esc closes": async ({ page, assert }) => {
    const open = () => page.until(() => document.getElementById("di-bounded-content").matches(":popover-open"), { message: "did not open" });
    const closed = () => page.until(() => !document.getElementById("di-bounded-content").matches(":popover-open"), { message: "stayed open" });
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.setAttribute("min", "2025-06-05"); i.setAttribute("max", "2025-07-20"); i.value = ""; i.dispatchEvent(new Event("change", { bubbles: true })); i.focus(); });
    await page.type("20250801");
    assert.deepEqual(await selected(page, "di-bounded-calendar"), [], "after max: not selected");
    assert.equal(await attr(page, "#di-bounded-calendar", "data-month"), "2025-07", "max's month shown");
    await page.press("ArrowDown");
    await open();
    await page.settle();
    assert.equal(await focusedDay(page), "2025-07-20", "focus on max");
    await page.press("ArrowLeft");
    assert.equal(await focusedDay(page), "2025-07-19", "the grid keyboard works");
    await page.press("Escape");
    await closed();
    assert.equal(await focused(page), "#di-bounded");
    // From the button, a date before min.
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.value = "2025-05-01"; i.dispatchEvent(new Event("change", { bubbles: true })); });
    await page.click("#di-bounded-trigger");
    await open();
    await page.settle();
    assert.equal(await focusedDay(page), "2025-06-05", "focus on min");
    await page.press("Escape");
    await closed();
    assert.equal(await focused(page), "#di-bounded-trigger");
    // No enabled day at all: focus stays inside the popover, so Esc still closes it.
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.setAttribute("max", "2025-06-01"); i.value = ""; i.dispatchEvent(new Event("change", { bubbles: true })); });
    await page.click("#di-bounded-trigger");
    await open();
    await page.settle();
    assert.equal(await page.eval(() => document.getElementById("di-bounded-content").contains(document.activeElement)), true, "focus inside the content");
    await page.press("Escape");
    await closed();
    await page.eval(() => { const i = document.getElementById("di-bounded"); i.setAttribute("max", "2025-07-20"); i.value = ""; i.dispatchEvent(new Event("change", { bubbles: true })); });
  },

  "date input: opening the calendar over a half-typed value is not leaving the field": async ({ page, assert }) => {
    const msg = () => page.eval(() => document.getElementById("di-date").closest("[data-slot=field]").querySelector("[data-castanet-date-error]")?.textContent || "");
    await page.eval(() => { const i = document.getElementById("di-date"); i.value = ""; i.dispatchEvent(new Event("change", { bubbles: true })); i.focus(); });
    await page.type("2031-0");
    await page.press("ArrowDown");
    await page.until(() => document.getElementById("di-date-content").matches(":popover-open"));
    await page.settle();
    assert.equal(await msg(), "", "no message from opening");
    await page.press("Escape");
    await page.until(() => !document.getElementById("di-date-content").matches(":popover-open"));
    assert.equal(await focused(page), "#di-date");
    assert.equal(await msg(), "", "back in the field: still none");
    await page.press("Tab");
    assert.equal(await msg(), "Enter a date as YYYY-MM-DD.", "leaving the field shows it");
    await page.eval(() => { const i = document.getElementById("di-date"); i.value = ""; i.dispatchEvent(new Event("change", { bubbles: true })); });
  },

  "date input: two messages side by side in a toolbar do not overlap": async ({ page, assert }) => {
    await page.eval(() => {
      for (const [id, v] of [["di-date", "2027-02-30"], ["di-bounded", "2025-08-01"]]) { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); }
    });
    const m = await page.eval(() => {
      const box = (el) => el.getBoundingClientRect();
      const f1 = document.getElementById("di-date").closest("[data-slot=field]");
      const f2 = document.getElementById("di-bounded").closest("[data-slot=field]");
      const e1 = box(f1.querySelector("[data-castanet-date-error]")), e2 = box(f2.querySelector("[data-castanet-date-error]"));
      const bar = box(f1.parentElement);
      return { e1r: e1.right, f1r: box(f1).right, e2l: e2.left, e1b: e1.bottom, e2b: e2.bottom, barB: bar.bottom };
    });
    assert.ok(m.e1r <= m.f1r + 0.5, `first message stays in its field (${m.e1r} > ${m.f1r})`);
    assert.ok(m.e1r <= m.e2l, "no overlap");
    assert.ok(Math.max(m.e1b, m.e2b) <= m.barB + 0.5, `room reserved (${m.e1b} / ${m.e2b} > ${m.barB})`);
    await page.eval(() => {
      for (const id of ["di-date", "di-bounded"]) { const i = document.getElementById(id); i.value = ""; i.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  },

  "date input: the check runs before data-confirm, and formnovalidate skips it": async ({ page, assert }) => {
    await page.eval(() => {
      window.__sub = [];
      document.getElementById("di-form").addEventListener("submit", (e) => { e.preventDefault(); window.__sub.push(new URLSearchParams(new FormData(e.target)).toString()); });
      document.getElementById("di-form").setAttribute("data-confirm", "Submit it?");
      document.getElementById("di-plain").value = "2027-02-31";
    });
    await page.click("#di-submit");
    await page.settle();
    assert.equal(await page.eval(() => !!document.querySelector("dialog[data-castanet-confirm]")), false, "invalid: no confirm dialog");
    assert.equal(await focused(page), "#di-plain");
    assert.equal(await page.eval(() => window.__sub.length), 0, "invalid: not submitted");
    await page.eval(() => { document.getElementById("di-plain").value = "2027-02-28"; });
    await page.click("#di-submit");
    await page.until(() => document.querySelector("dialog[data-castanet-confirm]")?.open, { message: "valid: the dialog opens" });
    await page.settle();
    await page.eval(() => { window.__sub = []; });
    await page.click('dialog[data-castanet-confirm] [data-variant="default"]');
    await page.until(() => !document.querySelector("dialog[data-castanet-confirm]"));
    assert.equal(await page.eval(() => window.__sub.length), 1, "confirmed: submitted once");
    await page.eval(() => {
      const f = document.getElementById("di-form");
      f.removeAttribute("data-confirm");
      window.__sub = [];
      document.getElementById("di-plain").value = "2027-02-31";
      const b = document.createElement("button");
      b.type = "submit"; b.id = "di-novalidate"; b.formNoValidate = true; b.textContent = "Save draft";
      f.appendChild(b);
    });
    await page.click("#di-novalidate");
    assert.equal(await page.eval(() => window.__sub.length), 1, "formnovalidate submits as typed");
    await page.eval(() => { document.getElementById("di-novalidate").remove(); const p = document.getElementById("di-plain"); p.value = ""; p.dispatchEvent(new Event("change", { bubbles: true })); });
  },
};
