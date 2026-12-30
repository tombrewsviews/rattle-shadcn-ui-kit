// Select: popover listbox + js/select.js (markup/ARIA, pointer, keyboard, typeahead, item-aligned and
// popper placement, scroll buttons, disabled, forms).
import { attr, focused, focusedText, isShown, rect } from "./lib/dom.mjs";

const opened = (page, id) =>
  page.until((c) => document.getElementById(c).matches(":popover-open") && document.getElementById(c).dataset.state === "open", { message: `${id} did not open` }, id);
const closed = (page, id) =>
  page.until((c) => !document.getElementById(c).matches(":popover-open"), { message: `${id} stayed open` }, id);
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);
const valueText = (page, trigger) => page.eval((t) => document.querySelector(`${t} [data-slot=select-value]`).textContent.trim(), trigger);

export default {
  "markup and ARIA: combobox trigger, listbox, options, labelled groups, placeholder": async ({ page, assert }) => {
    const t = "#trigger-fruit";
    assert.equal(await attr(page, t, "role"), "combobox");
    assert.equal(await attr(page, t, "aria-expanded"), "false");
    assert.equal(await attr(page, t, "aria-autocomplete"), "none");
    assert.equal(await attr(page, t, "aria-controls"), "content-fruit");
    assert.equal(await attr(page, t, "data-state"), "closed");
    assert.equal(await attr(page, t, "data-size"), "default");
    assert.equal(await attr(page, t, "data-placeholder"), "", "no value: data-placeholder");
    assert.equal(await valueText(page, t), "Select a fruit");
    assert.equal(await attr(page, "#content-fruit", "role"), "listbox");
    assert.equal(await attr(page, "#content-fruit", "popover"), "manual");
    const info = await page.eval(() => {
      const g = document.querySelector("#content-fruit [data-slot=select-group]");
      const label = document.getElementById(g.getAttribute("aria-labelledby"));
      const opts = [...document.querySelectorAll("#content-fruit [role=option]")];
      return { role: g.getAttribute("role"), label: label && label.textContent, n: opts.length, sel: opts.map((o) => o.getAttribute("aria-selected")) };
    });
    assert.deepEqual(info, { role: "group", label: "Fruits", n: 5, sel: ["false", "false", "false", "false", "false"] });
    // Colours: placeholder muted, a value in the foreground colour.
    const colors = await page.eval(() => [
      getComputedStyle(document.querySelector("#trigger-fruit")).color,
      getComputedStyle(document.querySelector("#trigger-size-default")).color,
    ]);
    assert.notEqual(colors[0], colors[1]);
  },

  "pointer: press opens item-aligned over the trigger; click selects, closes, refocuses": async ({ page, assert }) => {
    await page.eval(() => {
      window.__changes = [];
      document.addEventListener("castanet:value-change", (e) => window.__changes.push([e.target.id, e.detail.value, e.detail.text]));
    });
    await page.click("#trigger-fruit");
    await opened(page, "content-fruit");
    await page.settle();
    assert.equal(await attr(page, "#trigger-fruit", "aria-expanded"), "true");
    assert.equal(await attr(page, "#trigger-fruit", "data-state"), "open");
    assert.equal(await focusedText(page), "Apple", "nothing selected: focus the first item");
    const geo = await page.eval(() => {
      const r = (el) => el.getBoundingClientRect();
      const t = r(document.querySelector("#trigger-fruit"));
      const v = r(document.querySelector("#trigger-fruit [data-slot=select-value]"));
      const item = r(document.querySelector("#content-fruit [role=option]"));
      const text = r(document.querySelector("#content-fruit [role=option] [data-slot=select-item-text]"));
      const c = r(document.getElementById("content-fruit"));
      return { tc: t.top + t.height / 2, ic: item.top + item.height / 2, vl: v.left, tl: text.left, cw: c.width, tw: t.width };
    });
    assert.near(geo.ic, geo.tc, 1, "the first item is centred on the trigger");
    assert.near(geo.tl, geo.vl, 1, "item text starts where the value text starts");
    assert.ok(geo.cw >= geo.tw - 1, "at least as wide as the trigger");
    await page.click('#content-fruit [data-value="banana"]');
    await closed(page, "content-fruit");
    assert.equal(await valueText(page, "#trigger-fruit"), "Banana");
    assert.equal(await attr(page, "#trigger-fruit", "data-placeholder"), null);
    assert.equal(await attr(page, '#content-fruit [data-value="banana"]', "aria-selected"), "true");
    assert.equal(await attr(page, '#content-fruit [data-value="banana"]', "data-state"), "checked");
    assert.equal(await focused(page), "#trigger-fruit");
    assert.deepEqual(await page.eval(() => window.__changes), [["select-fruit", "banana", "Banana"]]);
    // Re-open: the selected item sits over the trigger and has focus.
    await page.click("#trigger-fruit");
    await opened(page, "content-fruit");
    await page.settle();
    assert.equal(await focusedText(page), "Banana");
    const g2 = await page.eval(() => {
      const t = document.querySelector("#trigger-fruit").getBoundingClientRect();
      const i = document.querySelector('#content-fruit [data-value="banana"]').getBoundingClientRect();
      return [t.top + t.height / 2, i.top + i.height / 2];
    });
    assert.near(g2[1], g2[0], 1);
    assert.equal(
      await page.eval(() => getComputedStyle(document.querySelector('#content-fruit [data-value="banana"] [data-slot=select-item-indicator]')).visibility),
      "visible",
      "check shown on the selected item"
    );
  },

  "pointer: releasing the opening press in place selects nothing; pointer down outside closes": async ({ page, assert }) => {
    const c = await page.center("#trigger-fruit");
    await page.mouse("mouseMoved", c.x, c.y);
    await page.mouse("mousePressed", c.x, c.y);
    await opened(page, "content-fruit");
    await page.mouse("mouseReleased", c.x, c.y);
    await page.settle();
    assert.equal(await isShown(page, "#content-fruit"), true);
    assert.equal(await valueText(page, "#trigger-fruit"), "Select a fruit");
    await page.click({ x: 900, y: 600 });
    await closed(page, "content-fruit");
    assert.equal(await attr(page, "#trigger-fruit", "aria-expanded"), "false");
  },

  "pointer: press, drag onto an item and release selects it": async ({ page, assert }) => {
    const c = await page.center("#trigger-fruit");
    await page.mouse("mouseMoved", c.x, c.y);
    await page.mouse("mousePressed", c.x, c.y);
    await opened(page, "content-fruit");
    await page.settle();
    const g = await page.center('#content-fruit [data-value="grapes"]');
    await page.mouse("mouseMoved", g.x, g.y);
    assert.equal(await focusedText(page), "Grapes", "hover focuses the item");
    await page.mouse("mouseReleased", g.x, g.y);
    await closed(page, "content-fruit");
    assert.equal(await valueText(page, "#trigger-fruit"), "Grapes");
  },

  "keyboard: Enter opens, arrows / Home / End move, disabled skipped, Enter selects, Escape closes": async ({ page, assert }) => {
    await focusOn(page, "#trigger-disabled-items");
    await page.press("Enter");
    await opened(page, "content-disabled-items");
    assert.equal(await focusedText(page), "Light");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "System", "Dark (disabled) is skipped");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "System", "no wrap");
    await page.press("Home");
    assert.equal(await focusedText(page), "Light");
    await page.press("End");
    assert.equal(await focusedText(page), "System");
    await page.press("Tab");
    assert.equal(await focusedText(page), "System", "Tab is blocked while open");
    await page.press("Enter");
    await closed(page, "content-disabled-items");
    assert.equal(await valueText(page, "#trigger-disabled-items"), "System");
    assert.equal(await focused(page), "#trigger-disabled-items");
    await page.press("ArrowDown");
    await opened(page, "content-disabled-items");
    assert.equal(await focusedText(page), "System", "opens on the selected item");
    await page.press("ArrowUp");
    await page.press("Escape");
    await closed(page, "content-disabled-items");
    assert.equal(await valueText(page, "#trigger-disabled-items"), "System", "Escape keeps the value");
    assert.equal(await focused(page), "#trigger-disabled-items");
    await page.press(" ");
    await opened(page, "content-disabled-items");
    await page.press("ArrowUp");
    await page.press(" ");
    await closed(page, "content-disabled-items");
    assert.equal(await valueText(page, "#trigger-disabled-items"), "Light", "Space selects");
  },

  "the focused item is data-highlighted (Radix); the closed list is display: none": async ({ page, assert }) => {
    await focusOn(page, "#trigger-fruit");
    await page.press("Enter");
    await opened(page, "content-fruit");
    const hl = () => page.eval(() => [...document.querySelectorAll("#content-fruit [data-highlighted]")].map((i) => i.textContent.trim()));
    assert.deepEqual(await hl(), [await focusedText(page)]);
    await page.press("ArrowDown");
    assert.deepEqual(await hl(), [await focusedText(page)], "moves with focus");
    await page.press("Escape");
    await closed(page, "content-fruit");
    assert.deepEqual(await hl(), [], "cleared on close");
    assert.equal(await page.eval(() => getComputedStyle(document.getElementById("content-fruit")).display), "none");
  },

  "typeahead: on the closed trigger it selects; open, it moves focus": async ({ page, assert }) => {
    await focusOn(page, "#trigger-fruit");
    await page.press("b");
    assert.equal(await valueText(page, "#trigger-fruit"), "Banana");
    assert.equal(await isShown(page, "#content-fruit"), false, "stays closed");
    await page.press("b");
    assert.equal(await valueText(page, "#trigger-fruit"), "Blueberry", "repeating the letter cycles");
    await new Promise((r) => setTimeout(r, 1100));
    await page.press("Enter");
    await opened(page, "content-fruit");
    await page.type("pi");
    assert.equal(await focusedText(page), "Pineapple");
  },

  "scrollable: selected item over the trigger, scroll buttons, hover scrolls": async ({ page, assert }) => {
    await page.click("#trigger-tz");
    await opened(page, "content-tz");
    await page.settle();
    const g = await page.eval(() => {
      const t = document.querySelector("#trigger-tz").getBoundingClientRect();
      const i = document.querySelector('#content-tz [data-value="ist"]').getBoundingClientRect();
      const c = document.getElementById("content-tz").getBoundingClientRect();
      return { tc: t.top + t.height / 2, ic: i.top + i.height / 2, top: c.top, bottom: c.bottom, vh: innerHeight };
    });
    assert.near(g.ic, g.tc, 1, "selected item centred on the trigger");
    assert.ok(g.top >= 9 && g.bottom <= g.vh - 9, "inside the viewport (10px padding)");
    assert.equal(await focusedText(page), "India Standard Time (IST)");
    assert.equal(await attr(page, "#content-tz [data-slot=select-scroll-up-button]", "hidden"), null, "can scroll up");
    assert.equal(await attr(page, "#content-tz [data-slot=select-scroll-down-button]", "hidden"), null, "can scroll down");
    const before = await page.eval(() => document.querySelector("#content-tz [data-slot=select-viewport]").scrollTop);
    await page.hover("#content-tz [data-slot=select-scroll-down-button]");
    await new Promise((r) => setTimeout(r, 300));
    const after = await page.eval(() => document.querySelector("#content-tz [data-slot=select-viewport]").scrollTop);
    assert.ok(after > before, `hovering the down button scrolls (${before} -> ${after})`);
    await page.press("End");
    await page.settle();
    assert.equal(await attr(page, "#content-tz [data-slot=select-scroll-down-button]", "hidden"), "", "at the end: no down button");
    const last = await page.eval(() => {
      const v = document.querySelector("#content-tz [data-slot=select-viewport]").getBoundingClientRect();
      const i = document.activeElement.getBoundingClientRect();
      return i.bottom <= v.bottom + 1 && i.top >= v.top - 1;
    });
    assert.ok(last, "the focused item is scrolled into view");
  },

  "popper: below the trigger with a 4px gap, flips/opens on top, aligns end": async ({ page, assert }) => {
    await page.click("#trigger-popper-bottom");
    await opened(page, "content-popper-bottom");
    await page.settle();
    assert.equal(await attr(page, "#content-popper-bottom", "data-side"), "bottom");
    let t = await rect(page, "#trigger-popper-bottom");
    let c = await rect(page, "#content-popper-bottom");
    assert.near(c.top, t.bottom + 4, 1, "translate-y-1 gap");
    assert.near(c.left + c.width / 2, t.left + t.width / 2, 1, "align center");
    assert.ok(c.width >= t.width - 1, "min-width: the trigger width");
    await page.press("Escape");
    await closed(page, "content-popper-bottom");
    await page.click("#trigger-popper-top");
    await opened(page, "content-popper-top");
    await page.settle();
    assert.equal(await attr(page, "#content-popper-top", "data-side"), "top");
    t = await rect(page, "#trigger-popper-top");
    c = await rect(page, "#content-popper-top");
    assert.near(c.bottom, t.top - 4, 1);
    await page.press("Escape");
    await closed(page, "content-popper-top");
    await page.click("#trigger-popper-end");
    await page.until(() => document.querySelector("#trigger-popper-end").getAttribute("aria-expanded") === "true");
    await page.settle();
    const geo = await page.eval(() => {
      const t = document.querySelector("#trigger-popper-end").getBoundingClientRect();
      const c = document.getElementById(document.querySelector("#trigger-popper-end").getAttribute("aria-controls")).getBoundingClientRect();
      return [t.right, c.right];
    });
    assert.near(geo[1], geo[0], 1, "align end");
  },

  "disabled select does not open; animation states on close": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.querySelector("#trigger-disabled").disabled), true);
    await page.click("#trigger-disabled");
    await page.settle();
    assert.equal(await attr(page, "#trigger-disabled", "aria-expanded"), "false");
    await focusOn(page, "#trigger-fruit");
    await page.press("Enter");
    await opened(page, "content-fruit");
    await page.settle();
    await page.press("Escape");
    assert.equal(await attr(page, "#content-fruit", "data-state"), "closed", "data-state flips at once (exit animation)");
    const anim = await page.eval(() => document.getElementById("content-fruit").getAnimations().length);
    assert.ok(anim > 0, "the exit animation runs");
    await closed(page, "content-fruit");
  },

  "sizes: default is 36px, sm is 32px": async ({ page, assert }) => {
    assert.equal((await rect(page, "#trigger-size-default")).height, 36);
    assert.equal((await rect(page, "#trigger-size-sm")).height, 32);
    assert.equal(await valueText(page, "#trigger-size-sm"), "Banana", "Select::value shows the item text");
  },

  "form: required blocks submit and marks invalid; the hidden input carries the value": async ({ page, assert }) => {
    await page.eval(() => {
      window.__submits = 0;
      document.getElementById("form-select").addEventListener("submit", (e) => {
        e.preventDefault();
        window.__submits++;
      });
    });
    assert.equal(await attr(page, "#trigger-form", "aria-required"), "true");
    await page.click("#submit-form");
    assert.equal(await page.eval(() => window.__submits), 0, "blocked");
    assert.equal(await attr(page, "#trigger-form", "aria-invalid"), "true");
    assert.equal(await focused(page), "#trigger-form");
    await page.press("Enter");
    await page.until(() => document.querySelector("#trigger-form").getAttribute("aria-expanded") === "true");
    await page.press("ArrowDown");
    await page.press("Enter");
    await page.until(() => document.querySelector("#trigger-form").getAttribute("aria-expanded") === "false");
    await page.until(() => !document.querySelector("#select-form [data-slot=select-content]").matches(":popover-open"));
    assert.equal(await page.eval(() => new FormData(document.getElementById("form-select")).get("framework")), "svelte");
    assert.equal(await attr(page, "#trigger-form", "aria-invalid"), null, "choosing a value clears the error");
    await page.click("#submit-form");
    assert.equal(await page.eval(() => window.__submits), 1);
  },

  "re-init is idempotent": async ({ page, assert }) => {
    await page.eval(() => window.Castanet.init(document));
    await page.click("#trigger-fruit");
    await opened(page, "content-fruit");
    await page.settle();
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Banana", "one ArrowDown moves one item (no double listeners)");
  },
};
