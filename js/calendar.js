/*
 * Calendar (port path C). Behaviour modelled on react-day-picker v9 (MIT), which shadcn's Calendar
 * wraps; keyboard per the WAI-ARIA APG date picker grid.
 *
 * Markup (src/calendar.rt): a [data-slot=calendar] root whose data attributes hold the whole state
 * (data-mode, data-month "YYYY-MM", data-selected "YYYY-MM-DD,...", data-range-from/-to, data-today,
 * data-week-starts-on, data-number-of-months, data-show-outside-days, data-show-week-number,
 * data-fixed-weeks, data-caption-layout, data-button-variant, data-disabled-dates /-before /-after
 * /-weekdays, data-start-month, data-end-month, data-required, data-output, data-close-popover).
 * This script re-renders .cn-calendar-months from them with the same markup as the Rust code.
 *
 * - Previous / next buttons and the month / year dropdowns change the month.
 * - Click / Enter / Space on a day selects it: single toggles (unless data-required), multiple
 *   toggles each day, range picks a start then an end (react-day-picker's addToRange).
 * - Keys on a day: ← → ±1 day, ↑ ↓ ±1 week, Home / End start / end of week, PageUp / PageDown
 *   ±1 month (Shift: ±1 year); disabled days are skipped and leaving the shown months navigates.
 *   One day is in the tab order (roving tabindex); the focused day's cell gets data-focused.
 */
(function (C) {
  "use strict";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var SVG = '<svg class="lucide lucide-NAME cn-icon CLS" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">PATH</svg>';
  var PATHS = {
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  };
  var focusDates = new WeakMap(); // root -> days number of the roving focus

  function svg(name, cls) {
    return SVG.replace("NAME", name).replace(" CLS", cls ? " " + cls : "").replace("PATH", PATHS[name]);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---- dates as day numbers (days since 1970-01-01, UTC arithmetic)

  function days(y, m, d) {
    return Math.round(Date.UTC(y, m - 1, d) / 864e5);
  }
  function ymd(n) {
    var t = new Date(n * 864e5);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  function daysIn(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }
  function weekday(n) {
    return (((n + 4) % 7) + 7) % 7;
  }
  function pad(n, w) {
    var s = String(Math.abs(n));
    while (s.length < w) s = "0" + s;
    return (n < 0 ? "-" : "") + s;
  }
  function iso(n) {
    var a = ymd(n);
    return pad(a.y, 4) + "-" + pad(a.m, 2) + "-" + pad(a.d, 2);
  }
  function parse(s) {
    var m = /^\s*(-?\d+)-(\d{1,2})(?:-(\d{1,2}))?\s*$/.exec(s || "");
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = m[3] ? +m[3] : 1;
    if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
    return days(y, mo, d);
  }
  function monthKey(n) {
    var a = ymd(n);
    return a.y * 12 + a.m;
  }
  function addMonths(n, k) {
    var a = ymd(n);
    var total = a.y * 12 + (a.m - 1) + k;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    return days(y, m, Math.min(a.d, daysIn(y, m)));
  }
  function firstOf(n) {
    var a = ymd(n);
    return days(a.y, a.m, 1);
  }
  function ordinal(n) {
    var t = n % 100;
    if (t >= 11 && t <= 13) return n + "th";
    return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  }
  function formatLong(n) {
    var a = ymd(n);
    return WEEKDAYS[weekday(n)] + ", " + MONTHS[a.m - 1] + " " + ordinal(a.d) + ", " + a.y;
  }
  function formatPPP(n) {
    var a = ymd(n);
    return MONTHS[a.m - 1] + " " + ordinal(a.d) + ", " + a.y;
  }
  function formatShort(n) {
    var a = ymd(n);
    return MONTHS[a.m - 1].slice(0, 3) + " " + pad(a.d, 2) + ", " + a.y;
  }

  // ---- config (state lives in the root's attributes)

  function list(root, name) {
    return (root.getAttribute(name) || "").split(",").map(parse).filter(function (n) { return n !== null; });
  }
  function config(root) {
    var a = function (n) { return root.getAttribute(n); };
    return {
      mode: a("data-mode") || "single",
      month: parse(a("data-month") || ""),
      today: parse(a("data-today") || ""),
      selected: list(root, "data-selected"),
      from: parse(a("data-range-from") || ""),
      to: parse(a("data-range-to") || ""),
      weekStart: (+a("data-week-starts-on") || 0) % 7,
      months: Math.max(1, Math.min(12, +a("data-number-of-months") || 1)),
      outside: a("data-show-outside-days") !== "false",
      weekNumber: a("data-show-week-number") === "true",
      fixed: a("data-fixed-weeks") === "true",
      layout: a("data-caption-layout") || "label",
      variant: a("data-button-variant") || "ghost",
      disabledDates: list(root, "data-disabled-dates"),
      before: parse(a("data-disabled-before") || ""),
      after: parse(a("data-disabled-after") || ""),
      weekdays: (a("data-disabled-weekdays") || "").split(",").filter(Boolean).map(Number),
      start: parse(a("data-start-month") || ""),
      end: parse(a("data-end-month") || ""),
      required: a("data-required") === "true",
    };
  }
  function isDisabled(c, n) {
    if (c.disabledDates.indexOf(n) >= 0) return true;
    if (c.before !== null && n < c.before) return true;
    if (c.after !== null && n > c.after) return true;
    return c.weekdays.indexOf(weekday(n)) >= 0;
  }
  function stateOf(c, n, outside) {
    var s = { outside: outside, today: c.today === n, disabled: isDisabled(c, n), selected: false, start: false, middle: false, end: false };
    if (c.mode === "range") {
      if (c.from !== null) {
        var to = c.to !== null ? c.to : c.from;
        var lo = Math.min(c.from, to), hi = Math.max(c.from, to);
        s.start = n === lo;
        s.end = c.to !== null && n === hi;
        s.middle = n > lo && n < hi;
        s.selected = n >= lo && n <= hi;
      }
    } else {
      s.selected = c.selected.indexOf(n) >= 0;
    }
    return s;
  }
  function focusTarget(c, first) {
    var last = addMonths(first, c.months) - 1;
    var shown = function (n) { return n >= first && n <= last; };
    var cands = (c.mode === "range" ? (c.from !== null ? [c.from] : []) : c.selected.slice()).sort(function (x, y) { return x - y; });
    for (var i = 0; i < cands.length; i++) if (shown(cands[i]) && !isDisabled(c, cands[i])) return cands[i];
    if (c.today !== null && shown(c.today) && !isDisabled(c, c.today)) return c.today;
    for (var n = first; n <= last; n++) if (!isDisabled(c, n)) return n;
    return null;
  }
  function weekNumber(c, weekStartDay) {
    var year = ymd(weekStartDay + 6).y;
    var jan1 = days(year, 1, 1);
    var back = (weekday(jan1) + 7 - c.weekStart) % 7;
    return Math.floor((weekStartDay - (jan1 - back)) / 7) + 1;
  }

  // ---- markup (mirrors src/calendar.rt)

  function navButton(c, dir, disabled) {
    var prev = dir < 0;
    return (
      '<button class="cn-button ' + (prev ? "cn-calendar-button-previous" : "cn-calendar-button-next") + '" type="button" data-slot="button" data-variant="' + esc(c.variant) +
      '" data-size="default" aria-label="' + (prev ? "Go to the Previous Month" : "Go to the Next Month") + '" data-calendar-nav="' + (prev ? "-1" : "1") + '"' +
      (disabled ? ' disabled="" aria-disabled="true"' : "") + ">" + svg(prev ? "chevron-left" : "chevron-right", "cn-calendar-chevron") + "</button>"
    );
  }

  function yearRange(c, month) {
    var y = ymd(month).y;
    var start = c.start !== null ? ymd(c.start).y : y - 100;
    var end = c.end !== null ? ymd(c.end).y : Math.max(y, c.today !== null ? ymd(c.today).y : y);
    // At most 1000 years either side (as src/calendar.rt's YEAR_SPAN).
    return [Math.max(Math.min(start, y), y - 1000), Math.min(Math.max(end, y), y + 1000)];
  }

  function dropdown(kind, label, options, current, shown) {
    var opts = options.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (o[0] === current ? " selected" : "") + (o[2] ? " disabled" : "") + ">" + esc(o[1]) + "</option>";
    }).join("");
    return (
      '<span class="cn-calendar-dropdown-root"><select class="cn-calendar-dropdown" aria-label="' + label + '" data-calendar-dropdown="' + kind + '">' + opts +
      '</select><span class="cn-calendar-caption-label" aria-hidden="true">' + esc(shown) + svg("chevron-down", "") + "</span></span>"
    );
  }

  function caption(c, month) {
    var a = ymd(month);
    var label = function (t) { return '<span class="cn-calendar-caption-label" role="status" aria-live="polite">' + esc(t) + "</span>"; };
    var monthDd = function () {
      var opts = MONTHS.map(function (name, i) {
        var k = a.y * 12 + i + 1;
        var off = (c.start !== null && k < monthKey(c.start)) || (c.end !== null && k > monthKey(c.end));
        return [String(i + 1), name.slice(0, 3), off];
      });
      return dropdown("month", "Choose the Month", opts, String(a.m), MONTHS[a.m - 1].slice(0, 3));
    };
    var yearDd = function () {
      var r = yearRange(c, month);
      var opts = [];
      for (var y = r[0]; y <= r[1]; y++) opts.push([String(y), String(y), false]);
      return dropdown("year", "Choose the Year", opts, String(a.y), String(a.y));
    };
    var inner;
    if (c.layout === "dropdown") inner = '<div class="cn-calendar-dropdowns">' + monthDd() + yearDd() + "</div>";
    else if (c.layout === "dropdown-months") inner = '<div class="cn-calendar-dropdowns">' + monthDd() + "<span>" + a.y + "</span></div>";
    else if (c.layout === "dropdown-years") inner = '<div class="cn-calendar-dropdowns"><span>' + MONTHS[a.m - 1].slice(0, 3) + "</span>" + yearDd() + "</div>";
    else inner = label(MONTHS[a.m - 1] + " " + a.y);
    return '<div class="cn-calendar-month-caption">' + inner + "</div>";
  }

  function dayButton(n, s, focus) {
    var single = s.selected && !s.start && !s.end && !s.middle;
    var label = formatLong(n);
    if (s.today) label = "Today, " + label;
    if (s.selected) label += ", selected";
    var tf = function (b) { return b ? "true" : "false"; };
    return (
      '<button class="cn-button cn-calendar-day-button" type="button" data-slot="button" data-variant="ghost" data-size="icon" data-day="' + iso(n) +
      '" data-selected-single="' + tf(single) + '" data-range-start="' + tf(s.start) + '" data-range-end="' + tf(s.end) + '" data-range-middle="' + tf(s.middle) +
      '" tabindex="' + (focus ? "0" : "-1") + '" aria-label="' + label + '"' + (s.disabled ? ' disabled=""' : "") + ">" + ymd(n).d + "</button>"
    );
  }

  function dayCell(c, n, s, focus) {
    var hidden = s.outside && !c.outside;
    var a = ' role="gridcell" data-day="' + iso(n) + '"';
    if (s.today) a += ' data-today="true"';
    if (s.selected && !hidden) a += ' data-selected="true" aria-selected="true"';
    if (s.disabled) a += ' data-disabled="true"';
    if (s.outside) a += ' data-outside="true"';
    if (hidden) a += ' data-hidden="true"';
    if (!hidden) {
      if (s.start) a += ' data-range-start="true"';
      if (s.middle) a += ' data-range-middle="true"';
      if (s.end) a += ' data-range-end="true"';
    }
    return '<td class="cn-calendar-day group/day"' + a + ">" + (hidden ? "" : dayButton(n, s, focus)) + "</td>";
  }

  function grid(c, month, focus) {
    var a = ymd(month);
    var title = MONTHS[a.m - 1] + " " + a.y;
    var h = '<table role="grid" class="cn-calendar-month-grid" aria-label="' + title + '"' + (c.mode !== "single" ? ' aria-multiselectable="true"' : "") + '><thead aria-hidden="true"><tr class="cn-calendar-weekdays">';
    if (c.weekNumber) h += '<th class="cn-calendar-week-number-header" aria-label="Week Number" scope="col"></th>';
    for (var i = 0; i < 7; i++) {
      var name = WEEKDAYS[(c.weekStart + i) % 7];
      h += '<th class="cn-calendar-weekday" aria-label="' + name + '" scope="col">' + name.slice(0, 2) + "</th>";
    }
    h += '</tr></thead><tbody class="cn-calendar-weeks">';
    var first = firstOf(month);
    var last = addMonths(first, 1) - 1;
    var day = first - ((weekday(first) + 7 - c.weekStart) % 7);
    for (var w = 0; w < 6 && (c.fixed || day <= last); w++) {
      h += '<tr class="cn-calendar-week">';
      if (c.weekNumber) {
        var wn = weekNumber(c, day);
        h += '<td class="cn-calendar-week-number" role="rowheader" aria-label="Week ' + wn + '"><div class="cn-calendar-week-number-inner">' + wn + "</div></td>";
      }
      for (var k = 0; k < 7; k++, day++) {
        var d = ymd(day);
        var outside = d.m !== a.m || d.y !== a.y;
        h += dayCell(c, day, stateOf(c, day, outside), !outside && focus === day);
      }
      h += "</tr>";
    }
    return h + "</tbody></table>";
  }

  function monthsHtml(c, first, focus) {
    if (first === null) return "";
    var prevOff = c.start !== null && monthKey(first) <= monthKey(c.start);
    var nextOff = c.end !== null && monthKey(addMonths(first, c.months - 1)) >= monthKey(c.end);
    var h = '<nav class="cn-calendar-nav" aria-label="Navigation bar">' + navButton(c, -1, prevOff) + navButton(c, 1, nextOff) + "</nav>";
    for (var i = 0; i < c.months; i++) {
      var m = addMonths(first, i);
      h += '<div class="cn-calendar-month" data-calendar-month="' + iso(m).slice(0, 7) + '">' + caption(c, m) + grid(c, m, focus) + "</div>";
    }
    return h;
  }

  // ---- render + state changes

  function shownFirst(root, c) {
    if (c.month !== null) return firstOf(c.month);
    var pick = c.mode === "range" ? c.from : c.selected[0];
    var base = pick !== null && pick !== undefined ? pick : c.today;
    return base === null || base === undefined ? null : firstOf(base);
  }

  function render(root, focusDay) {
    var c = config(root);
    var first = shownFirst(root, c);
    if (first !== null && !root.getAttribute("data-month")) root.setAttribute("data-month", iso(first).slice(0, 7));
    var last = first === null ? null : addMonths(first, c.months) - 1;
    var focus = focusDay !== undefined && focusDay !== null && focusDay >= first && focusDay <= last ? focusDay : first === null ? null : focusTarget(c, first);
    if (focus !== null) focusDates.set(root, focus);
    var box = root.querySelector(".cn-calendar-months");
    if (box) box.innerHTML = monthsHtml(c, first, focus);
    syncInputs(root, c);
    syncOutput(root, c);
  }

  function syncInputs(root, c) {
    var box = root.querySelector("[data-calendar-inputs]");
    if (!box) return;
    var name = box.getAttribute("data-calendar-inputs");
    var input = function (n, v) {
      return '<input type="hidden" name="' + esc(n) + '" value="' + esc(v) + '" data-slot="calendar-input">';
    };
    if (c.mode === "range") box.innerHTML = input(name + "_from", c.from !== null ? iso(c.from) : "") + input(name + "_to", c.to !== null ? iso(c.to) : "");
    else if (c.mode === "multiple") box.innerHTML = c.selected.map(function (n) { return input(name, iso(n)); }).join("");
    else box.innerHTML = input(name, c.selected.length ? iso(c.selected[0]) : "");
  }

  function syncOutput(root, c) {
    var id = root.getAttribute("data-output");
    var out = id && document.getElementById(id);
    if (!out) return;
    if (!out.hasAttribute("data-placeholder")) out.setAttribute("data-placeholder", out.textContent);
    var text;
    if (c.mode === "range") text = c.from === null ? "" : formatShort(c.from) + (c.to !== null && c.to !== c.from ? " - " + formatShort(c.to) : "");
    else if (c.mode === "multiple") text = c.selected.length ? (c.selected.length === 1 ? formatPPP(c.selected[0]) : c.selected.length + " dates") : "";
    else text = c.selected.length ? formatPPP(c.selected[0]) : "";
    out.textContent = text || out.getAttribute("data-placeholder");
    if (text) out.removeAttribute("data-empty");
    else out.setAttribute("data-empty", "");
  }

  function value(root, c) {
    if (c.mode === "range") return { from: c.from !== null ? iso(c.from) : "", to: c.to !== null ? iso(c.to) : "" };
    if (c.mode === "multiple") return c.selected.map(iso);
    return c.selected.length ? iso(c.selected[0]) : "";
  }

  // react-day-picker's addToRange (min 0).
  function addToRange(n, from, to, required) {
    if (from === null && to === null) return [n, n];
    if (from !== null && to === null) {
      if (n === from) return [from, n];
      return n < from ? [n, from] : [from, n];
    }
    if (n === from && n === to) return required ? [from, to] : [null, null];
    if (n === from) return [from, n];
    if (n === to) return [n, n];
    if (n < from) return [n, to];
    return [from, n];
  }

  function choose(root, n) {
    var c = config(root);
    if (isDisabled(c, n)) return;
    if (c.mode === "range") {
      var r = addToRange(n, c.from, c.to, c.required);
      if (r[0] === null) {
        root.removeAttribute("data-range-from");
        root.removeAttribute("data-range-to");
      } else {
        root.setAttribute("data-range-from", iso(r[0]));
        root.setAttribute("data-range-to", iso(r[1]));
      }
    } else if (c.mode === "multiple") {
      var sel = c.selected.slice();
      var i = sel.indexOf(n);
      if (i >= 0) {
        if (!(c.required && sel.length === 1)) sel.splice(i, 1);
      } else {
        sel.push(n);
      }
      sel.sort(function (x, y) { return x - y; });
      root.setAttribute("data-selected", sel.map(iso).join(","));
    } else {
      var on = c.selected[0] === n;
      root.setAttribute("data-selected", on && !c.required ? "" : iso(n));
    }
    render(root, n);
    focusDay(root, n);
    var nc = config(root);
    C.emit(root, "castanet:value-change", { value: value(root, nc) });
    if (root.getAttribute("data-close-popover") === "true") {
      var done = nc.mode === "range" ? nc.from !== null && nc.to !== null && nc.from !== nc.to : nc.mode === "single" ? nc.selected.length > 0 : false;
      var pop = root.closest("[popover]");
      if (!done || !pop || !pop.matches(":popover-open")) return;
      // A Castanet popover closes through its API (focus back on its trigger); a bare [popover]
      // is hidden directly.
      if (!(C.popover && C.popover.close(pop, true)) && typeof pop.hidePopover === "function") {
        pop.hidePopover();
      }
    }
  }

  function focusDay(root, n) {
    var b = root.querySelector('.cn-calendar-day:not([data-outside]) > button[data-day="' + iso(n) + '"]') || root.querySelector('button[data-day="' + iso(n) + '"]');
    if (b) C.focus(b);
  }

  function setMonth(root, first, focus) {
    var c = config(root);
    if (c.start !== null && monthKey(first) < monthKey(c.start)) first = firstOf(c.start);
    if (c.end !== null && monthKey(addMonths(first, c.months - 1)) > monthKey(c.end)) first = addMonths(firstOf(c.end), -(c.months - 1));
    var before = root.getAttribute("data-month");
    root.setAttribute("data-month", iso(first).slice(0, 7));
    render(root, focus);
    if (before !== root.getAttribute("data-month")) C.emit(root, "castanet:month-change", { month: root.getAttribute("data-month") });
  }

  function navigate(root, from, key, shift) {
    var c = config(root);
    var step;
    var rtl = getComputedStyle(root).direction === "rtl";
    if (key === "ArrowLeft") step = function (n) { return n + (rtl ? 1 : -1); };
    else if (key === "ArrowRight") step = function (n) { return n + (rtl ? -1 : 1); };
    else if (key === "ArrowUp") step = function (n) { return n - 7; };
    else if (key === "ArrowDown") step = function (n) { return n + 7; };
    else if (key === "PageUp") step = function (n) { return addMonths(n, shift ? -12 : -1); };
    else if (key === "PageDown") step = function (n) { return addMonths(n, shift ? 12 : 1); };
    else if (key === "Home") step = function (n) { return n - ((weekday(n) + 7 - c.weekStart) % 7); };
    else if (key === "End") step = function (n) { return n + (6 - ((weekday(n) + 7 - c.weekStart) % 7)); };
    else return null;
    var lo = c.start !== null ? firstOf(c.start) : -Infinity;
    var hi = c.end !== null ? addMonths(firstOf(c.end), 1) - 1 : Infinity;
    var target = step(from);
    // Skip disabled days in the direction of travel (react-day-picker tries up to a year).
    var dir = target >= from ? 1 : -1;
    for (var i = 0; i < 366 && isDisabled(c, target) && target >= lo && target <= hi; i++) target += dir;
    if (target < lo || target > hi || isDisabled(c, target)) return from;
    return target;
  }

  function setup(root) {
    if (!root.querySelector(".cn-calendar-months")) return;
    var needsRender = false;
    if (!root.hasAttribute("data-today")) {
      var now = new Date();
      root.setAttribute("data-today", iso(days(now.getFullYear(), now.getMonth() + 1, now.getDate())));
      needsRender = true;
    }
    if (!root.getAttribute("data-month")) needsRender = true;
    if (needsRender) render(root);
    else {
      var btn = root.querySelector('.cn-calendar-day-button[tabindex="0"]');
      if (btn) focusDates.set(root, parse(btn.getAttribute("data-day")));
      syncOutput(root, config(root));
    }

    root.addEventListener("click", function (e) {
      var nav = e.target.closest("[data-calendar-nav]");
      if (nav && root.contains(nav)) {
        if (nav.disabled) return;
        var c = config(root);
        var dir = +nav.getAttribute("data-calendar-nav");
        var first = shownFirst(root, c);
        if (first === null) return;
        setMonth(root, addMonths(first, dir));
        var again = root.querySelector('[data-calendar-nav="' + dir + '"]');
        if (again && !again.disabled) C.focus(again);
        else focusDay(root, focusDates.get(root));
        return;
      }
      var b = e.target.closest(".cn-calendar-day-button");
      if (!b || !root.contains(b) || b.disabled) return;
      choose(root, parse(b.getAttribute("data-day")));
    });

    root.addEventListener("change", function (e) {
      var sel = e.target.closest("[data-calendar-dropdown]");
      if (!sel) return;
      var c = config(root);
      var cur = ymd(shownFirst(root, c));
      var kind = sel.getAttribute("data-calendar-dropdown");
      var y = kind === "year" ? +sel.value : cur.y;
      var m = kind === "month" ? +sel.value : cur.m;
      setMonth(root, days(y, m, 1));
      var again = root.querySelector('[data-calendar-dropdown="' + kind + '"]');
      if (again) C.focus(again);
    });

    root.addEventListener("keydown", function (e) {
      var b = e.target.closest(".cn-calendar-day-button");
      if (!b || !root.contains(b) || e.altKey || e.ctrlKey || e.metaKey) return;
      var from = parse(b.getAttribute("data-day"));
      var target = navigate(root, from, e.key, e.shiftKey);
      if (target === null) return;
      e.preventDefault();
      if (target === from) return;
      var c = config(root);
      var first = shownFirst(root, c);
      var last = addMonths(first, c.months) - 1;
      if (target < first) setMonth(root, firstOf(target), target);
      else if (target > last) setMonth(root, addMonths(firstOf(target), -(c.months - 1)), target);
      else render(root, target);
      focusDay(root, target);
    });

    root.addEventListener("focusin", function (e) {
      var b = e.target.closest(".cn-calendar-day-button");
      if (!b) return;
      var td = b.parentNode;
      td.setAttribute("data-focused", "true");
      focusDates.set(root, parse(b.getAttribute("data-day")));
      // Roving tabindex: the focused day is the grid's one tab stop.
      Array.prototype.forEach.call(root.querySelectorAll('.cn-calendar-day-button[tabindex="0"]'), function (x) {
        if (x !== b) x.setAttribute("tabindex", "-1");
      });
      b.setAttribute("tabindex", "0");
    });
    root.addEventListener("focusout", function (e) {
      var b = e.target.closest && e.target.closest(".cn-calendar-day-button");
      if (b && b.parentNode) b.parentNode.removeAttribute("data-focused");
    });
  }

  C.register("calendar", function (root) {
    C.claim(root, '[data-slot="calendar"]', "calendar").forEach(setup);
  });
})(window.Castanet);
