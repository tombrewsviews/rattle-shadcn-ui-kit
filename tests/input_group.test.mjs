// Input Group: markup, 36px group, addon order/alignment, focus and invalid state on the group,
// addon click focuses the input, button sizes, block addons, textarea.
import { attr, focused, rect, style } from "./lib/dom.mjs";

export default {
  "markup: group role, control slot, addons with data-align": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const g = document.getElementById("ig-search");
      return {
        role: g.getAttribute("role"),
        slot: g.dataset.slot,
        control: g.querySelector("input").dataset.slot,
        aligns: [...g.querySelectorAll('[data-slot="input-group-addon"]')].map((a) => [a.getAttribute("role"), a.dataset.align]),
        h: g.getBoundingClientRect().height,
        inputBorder: getComputedStyle(g.querySelector("input")).borderTopWidth,
        inputBg: getComputedStyle(g.querySelector("input")).backgroundColor,
      };
    });
    assert.equal(r.role, "group");
    assert.equal(r.slot, "input-group");
    assert.equal(r.control, "input-group-control");
    assert.deepEqual(r.aligns, [["group", "inline-start"], ["group", "inline-end"]]);
    assert.equal(r.h, 36);
    assert.equal(r.inputBorder, "0px");
    assert.equal(r.inputBg, "rgba(0, 0, 0, 0)");
  },

  "inline-start addon is ordered first and the input padding shrinks to pl-2": async ({ page, assert }) => {
    const icon = await rect(page, "#ig-search-icon");
    const input = await rect(page, "#ig-search-input");
    assert.ok(icon.right <= input.left + 0.5, "icon is left of the input");
    assert.equal(await style(page, "#ig-search-input", "padding-left"), "8px");
    assert.equal(await style(page, "#ig-search-icon svg", "width"), "16px");
  },

  "focusing the control rings the whole group, not the input": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("ig-search-input").focus());
    await page.settle();
    assert.match(await style(page, "#ig-search", "box-shadow"), /3px/);
    assert.doesNotMatch(await style(page, "#ig-search-input", "box-shadow"), /3px/);
  },

  "clicking an addon focuses the input; clicking an addon button does not": async ({ page, assert }) => {
    await page.click("#ig-search-icon");
    assert.equal(await focused(page), "#ig-search-input");
    await page.click("#ig-btn-xs");
    assert.equal(await focused(page), "#ig-btn-xs");
  },

  "invalid control turns the group border destructive": async ({ page, assert }) => {
    const [b, d] = await page.eval(() => {
      const p = document.createElement("div");
      p.style.color = "var(--destructive)";
      document.body.append(p);
      return [getComputedStyle(document.getElementById("ig-invalid-group")).borderTopColor, getComputedStyle(p).color];
    });
    assert.equal(b, d);
  },

  "button sizes: xs 24px, sm 32px, icon-xs 24x24, icon-sm 32x32; ghost, text-sm": async ({ page, assert }) => {
    const r = await page.eval(() =>
      ["xs", "sm", "icon-xs", "icon-sm"].map((s) => {
        const b = document.getElementById(`ig-btn-${s}`);
        const x = b.getBoundingClientRect();
        return [s, b.dataset.size, b.dataset.variant, x.height, s.startsWith("icon") ? x.width : null, getComputedStyle(b).fontSize, b.type];
      })
    );
    assert.deepEqual(r, [
      ["xs", "xs", "ghost", 24, null, "14px", "button"],
      ["sm", "sm", "ghost", 32, null, "14px", "button"],
      ["icon-xs", "icon-xs", "ghost", 24, 24, "14px", "button"],
      ["icon-sm", "icon-sm", "ghost", 32, 32, "14px", "button"],
    ]);
    assert.equal(await style(page, "#ig-btn-icon-xs svg", "width"), "16px");
  },

  "block-start addon stacks above the input (flex-col, h-auto)": async ({ page, assert }) => {
    const g = await page.eval(() => {
      const g = document.getElementById("ig-block-start");
      return { dir: getComputedStyle(g).flexDirection, h: g.getBoundingClientRect().height };
    });
    assert.equal(g.dir, "column");
    assert.ok(g.h > 36);
    const addon = await rect(page, '#ig-block-start [data-slot="input-group-addon"]');
    const input = await rect(page, "#ig-full-name");
    assert.ok(addon.bottom <= input.top + 0.5);
  },

  "textarea group grows; block-end addon below; no resize": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const g = document.getElementById("ig-chat");
      const t = document.getElementById("ig-chat-input");
      const a = g.querySelector('[data-align="block-end"]');
      return { h: g.getBoundingClientRect().height, resize: getComputedStyle(t).resize, below: a.getBoundingClientRect().top >= t.getBoundingClientRect().bottom - 0.5 };
    });
    assert.ok(r.h > 36);
    assert.equal(r.resize, "none");
    assert.ok(r.below);
    await page.click("#ig-chat-input");
    await page.type("hi");
    assert.equal(await page.eval(() => document.getElementById("ig-chat-input").value), "hi");
  },

  "disabled group dims its addons": async ({ page, assert }) => {
    assert.equal(await attr(page, "#ig-disabled", "data-disabled"), "true");
    assert.equal(await style(page, '#ig-disabled [data-slot="input-group-addon"]', "opacity"), "0.5");
  },
};
