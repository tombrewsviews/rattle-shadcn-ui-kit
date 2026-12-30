// Generic alignment checker (runs inside the page).
//
// Rows checked:
//   - every Toolbar ([data-slot=toolbar]) and every centred Inline ([data-slot=inline][data-align=center]);
//   - every other visible flex row that holds at least one text-like form control (input,
//     select, [role=combobox]) and at least two control items.
// Opt out (e.g. a row that shows several sizes on purpose) with data-castanet-align="off" on the
// row or an ancestor.
//
// In each visual line of a row (wrapped lines are checked separately; a nowrap row is one line):
//   - control boxes share one height (±1px): input, select, textarea-free controls, button,
//     [role=combobox], checkbox/radio labels (an item holding a checkbox or radio), and the control
//     inside a label-over-control Field;
//   - every item (controls and plain text) shares one vertical centre (±1px), measured on the
//     control box for labelled fields;
//   - labels of label-over-control fields sit the same distance above their control (±1px) and
//     share one top.
//
// Returns { rows, problems: [string] }.

function inPage() {
  const TOL = 1.01;
  const CONTROL =
    'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), select, button, [role="combobox"], [data-slot="select-trigger"], [data-slot="input-group"]';
  const TEXTLIKE = 'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="submit"]):not([type="button"]), select, [role="combobox"]';
  const CHECK = 'input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"], [role="switch"]';

  const visible = (el) => {
    if (!el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.position !== "absolute" && cs.position !== "fixed";
  };
  const name = (el) => {
    if (el.id) return `#${el.id}`;
    const slot = el.getAttribute("data-slot");
    const txt = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
    return `${el.tagName.toLowerCase()}${slot ? `[data-slot=${slot}]` : ""}${txt ? ` "${txt}"` : ""}`;
  };
  const rowName = (row) => {
    const demo = row.closest("[data-demo]");
    return `${name(row)}${demo ? ` in example "${demo.getAttribute("data-demo")}"` : ""}`;
  };
  const isVerticalField = (el) =>
    el.matches('[data-slot="field"]') && getComputedStyle(el).flexDirection.startsWith("column");

  function describe(item) {
    if (isVerticalField(item)) {
      const control = [...item.children].find((c) => c.matches(CONTROL) && visible(c)) || item.querySelector(CONTROL);
      const label = [...item.children].find((c) => c.matches('[data-slot="field-label"]'));
      if (control) return { item, kind: "field", box: control.getBoundingClientRect(), label: label && label.getBoundingClientRect(), control };
      return { item, kind: "other", box: item.getBoundingClientRect() };
    }
    if (item.matches(CONTROL)) return { item, kind: "control", box: item.getBoundingClientRect() };
    if (item.querySelector(CHECK) && !item.querySelector(TEXTLIKE)) return { item, kind: "checkbox-label", box: item.getBoundingClientRect() };
    return { item, kind: "other", box: item.getBoundingClientRect() };
  }

  // Children of `el`, looking through display:contents wrappers (Dialog/DropdownMenu roots).
  const flatten = (el) =>
    [...el.children].flatMap((c) => (getComputedStyle(c).display === "contents" ? flatten(c) : [c]));

  const rows = new Set();
  for (const r of document.querySelectorAll('[data-slot="toolbar"], [data-slot="inline"]')) {
    if (r.matches('[data-slot="inline"]') && r.getAttribute("data-align") !== "center") continue;
    rows.add(r);
  }
  for (const el of document.body.querySelectorAll("*")) {
    if (rows.has(el)) continue;
    const cs = getComputedStyle(el);
    if (!cs.display.includes("flex") || !cs.flexDirection.startsWith("row")) continue;
    const kids = flatten(el).filter(visible);
    if (!kids.some((k) => k.matches(TEXTLIKE))) continue;
    if (kids.filter((k) => k.matches(CONTROL) || k.querySelector(CHECK)).length < 2) continue;
    rows.add(el);
  }

  const problems = [];
  let checked = 0;
  for (const row of rows) {
    if (row.closest('[data-castanet-align="off"]')) continue;
    if (!row.getClientRects().length || row.closest("dialog:not([open]), [popover]:not(:popover-open)")) continue;
    const entries = flatten(row).filter(visible).map(describe);
    if (entries.length < 2) continue;
    checked++;
    // Group into visual lines by overlapping vertical ranges of the measured boxes.
    // A row that cannot wrap is one line, however far an item has strayed.
    const nowrap = getComputedStyle(row).flexWrap === "nowrap";
    const lines = [];
    for (const e of entries.sort((a, b) => a.box.top - b.box.top)) {
      const line = nowrap ? lines[0] : lines.find((l) => e.box.top < l.bottom - 1 && e.box.bottom > l.top + 1);
      if (line) {
        line.items.push(e);
        line.top = Math.min(line.top, e.box.top);
        line.bottom = Math.max(line.bottom, e.box.bottom);
      } else lines.push({ top: e.box.top, bottom: e.box.bottom, items: [e] });
    }
    for (const line of lines) {
      if (line.items.length < 2) continue;
      const controls = line.items.filter((e) => e.kind !== "other");
      const ref = controls[0] || line.items[0];
      const refCentre = ref.box.top + ref.box.height / 2;
      for (const e of controls) {
        if (Math.abs(e.box.height - ref.box.height) > TOL) {
          problems.push(`${rowName(row)}: ${name(e.item)} is ${e.box.height.toFixed(1)}px tall, ${name(ref.item)} ${ref.box.height.toFixed(1)}px`);
        }
      }
      for (const e of line.items) {
        const c = e.box.top + e.box.height / 2;
        if (Math.abs(c - refCentre) > TOL) {
          problems.push(`${rowName(row)}: ${name(e.item)} centre ${c.toFixed(1)} vs ${name(ref.item)} ${refCentre.toFixed(1)}`);
        }
      }
      const fields = line.items.filter((e) => e.kind === "field" && e.label);
      if (fields.length > 1) {
        const f0 = fields[0];
        const gap0 = f0.box.top - f0.label.bottom;
        for (const f of fields) {
          const gap = f.box.top - f.label.bottom;
          if (Math.abs(gap - gap0) > TOL) problems.push(`${rowName(row)}: label of ${name(f.item)} is ${gap.toFixed(1)}px above its control, ${name(f0.item)} ${gap0.toFixed(1)}px`);
          if (Math.abs(f.label.top - f0.label.top) > TOL) problems.push(`${rowName(row)}: label of ${name(f.item)} top ${f.label.top.toFixed(1)} vs ${f0.label.top.toFixed(1)}`);
        }
      }
    }
  }
  return { rows: checked, problems };
}

/** Runs the checker in `page` (a tests/lib/chrome.mjs Page). */
export function checkAlignment(page) {
  return page.eval(inPage);
}
