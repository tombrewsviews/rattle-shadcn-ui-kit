// Native Select: wrapper/select/icon markup, sizes, focus, invalid, disabled, keyboard, groups.
import { attr, style } from "./lib/dom.mjs";

export default {
  "markup: wrapper, select, chevron icon": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const s = document.getElementById("ns-status");
      const w = s.parentElement;
      const i = w.querySelector('[data-slot="native-select-icon"]');
      return { wslot: w.dataset.slot, slot: s.dataset.slot, size: s.dataset.size, h: s.getBoundingClientRect().height, appearance: getComputedStyle(s).appearance, pr: getComputedStyle(s).paddingRight, icon: !!i, hidden: i.getAttribute("aria-hidden"), iw: i.getBoundingClientRect().width, pe: getComputedStyle(i).pointerEvents, ww: w.getBoundingClientRect().width, sw: s.getBoundingClientRect().width };
    });
    assert.equal(r.wslot, "native-select-wrapper");
    assert.equal(r.slot, "native-select");
    assert.equal(r.size, "default");
    assert.equal(r.h, 36);
    assert.equal(r.appearance, "none");
    assert.equal(r.pr, "36px");
    assert.ok(r.icon);
    assert.equal(r.hidden, "true");
    assert.equal(r.iw, 16);
    assert.equal(r.pe, "none");
    assert.equal(r.ww, r.sw, "w-fit wrapper, w-full select");
  },

  "icon is vertically centred, 14px from the right": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const s = document.getElementById("ns-status").getBoundingClientRect();
      const i = document.getElementById("ns-status").parentElement.querySelector("svg").getBoundingClientRect();
      return { dc: i.top + i.height / 2 - (s.top + s.height / 2), dr: s.right - i.right };
    });
    assert.near(r.dc, 0, 0.5);
    assert.near(r.dr, 14, 0.5);
  },

  "sm is 32px": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("ns-size-sm").getBoundingClientRect().height), 32);
    assert.equal(await page.eval(() => document.getElementById("ns-size-default").getBoundingClientRect().height), 36);
  },

  "focus ring, invalid border, disabled wrapper dimmed": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("ns-status").focus());
    await page.settle();
    assert.match(await style(page, "#ns-status", "box-shadow"), /3px/);
    const [b, d] = await page.eval(() => {
      const p = document.createElement("div");
      p.style.color = "var(--destructive)";
      document.body.append(p);
      return [getComputedStyle(document.getElementById("ns-invalid")).borderTopColor, getComputedStyle(p).color];
    });
    assert.equal(b, d);
    assert.equal(await page.eval(() => getComputedStyle(document.getElementById("ns-disabled").parentElement).opacity), "0.5");
  },

  "keyboard changes the value; options and optgroups carry their slots": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("ns-status").focus());
    await page.press("d");
    assert.equal(await page.eval(() => document.getElementById("ns-status").value), "done", "typeahead");
    const r = await page.eval(() => ({
      groups: [...document.querySelectorAll('#ns-groups [data-slot="native-select-optgroup"]')].map((g) => g.label),
      opt: document.querySelector('#ns-groups [data-slot="native-select-option"]').dataset.slot,
    }));
    assert.deepEqual(r.groups, ["Engineering", "Sales", "Operations"]);
    assert.equal(r.opt, "native-select-option");
    assert.equal(await attr(page, "#ns-dis-opt option[value=team]", "disabled"), "");
  },

  "toolbar: select lines up with the input and button": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const row = document.querySelector('[data-demo="table-toolbar"] [data-slot="toolbar"]');
      return [...row.querySelectorAll("input, select, button")].map((e) => {
        const b = e.getBoundingClientRect();
        return [b.height, b.top + b.height / 2];
      });
    });
    for (const [h, c] of r) {
      assert.equal(h, r[0][0]);
      assert.near(c, r[0][1], 0.5);
    }
  },
};
