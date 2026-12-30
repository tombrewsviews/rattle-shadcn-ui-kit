// Combobox: Base UI-style combobox (js/combobox.js): markup/ARIA, filtering, keyboard, pointer,
// clear, auto highlight, multiple with chips, groups, button trigger, disabled, forms.
import { attr, focused, rect } from "./lib/dom.mjs";

const isOpen = (page, content) => page.eval((c) => document.getElementById(c).hasAttribute("data-open"), content);
const opened = (page, content) =>
  page.until((c) => document.getElementById(c).hasAttribute("data-open") && document.getElementById(c).matches(":popover-open"), { message: `${content} did not open` }, content);
const closed = (page, content) =>
  page.until((c) => !document.getElementById(c).matches(":popover-open"), { message: `${content} stayed open` }, content);
const shown = (page, content) =>
  page.eval((c) => [...document.querySelectorAll(`#${c} [data-slot=combobox-item]`)].filter((i) => i.offsetParent !== null).map((i) => i.textContent.trim()), content);
const highlighted = (page, content) =>
  page.eval((c) => {
    const h = document.querySelector(`#${c} [data-highlighted]`);
    return h ? h.textContent.trim() : null;
  }, content);
const hidden = (page, root) =>
  page.eval((r) => [...document.querySelectorAll(`#${r} > [data-slot=combobox-hidden-input]`)].map((i) => i.value), root);
// Popup items are position: fixed; page.click/hover would scrollIntoView first and move the page
// under them. Point at them where they are instead.
const at = (page, sel) =>
  page.eval((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel);
const clickItem = async (page, sel) => page.click(await at(page, sel));
const hoverItem = async (page, sel) => {
  const p = await at(page, sel);
  await page.mouse("mouseMoved", p.x, p.y);
};
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);
const val = (page, sel) => page.eval((s) => document.querySelector(s).value, sel);

export default {
  "markup and ARIA: combobox input, listbox, controls, labelled groups, trigger button": async ({ page, assert }) => {
    const info = await page.eval(() => {
      const input = document.getElementById("cb-basic-input");
      const list = document.querySelector("#cb-basic-content [data-slot=combobox-list]");
      const group = input.closest("[data-slot=input-group]");
      const btn = group.querySelector("[data-slot=input-group-button]");
      const g = document.querySelector("#cb-groups-content [data-slot=combobox-group]");
      return {
        role: input.getAttribute("role"),
        auto: input.getAttribute("aria-autocomplete"),
        expanded: input.getAttribute("aria-expanded"),
        controls: input.getAttribute("aria-controls") === list.id,
        listRole: list.getAttribute("role"),
        groupRole: group.getAttribute("role"),
        btnLabel: btn.getAttribute("aria-label"),
        btnTab: btn.getAttribute("tabindex"),
        options: document.querySelectorAll("#cb-basic-content [role=option]").length,
        groupLabel: document.getElementById(g.getAttribute("aria-labelledby")).textContent,
        name: document.querySelector("#cb-basic > [data-slot=combobox-hidden-input]") === null,
        height: group.getBoundingClientRect().height,
      };
    });
    assert.deepEqual(info, {
      role: "combobox",
      auto: "list",
      expanded: "false",
      controls: true,
      listRole: "listbox",
      groupRole: "group",
      btnLabel: "Open",
      btnTab: "-1",
      options: 5,
      groupLabel: "Americas",
      name: true,
      height: 36,
    });
    assert.equal(await attr(page, "#cb-chips-content [data-slot=combobox-list]", "aria-multiselectable"), "true");
  },

  "typing opens and filters; positioned under the input (offset 6, anchor width + 28px)": async ({ page, assert }) => {
    await focusOn(page, "#cb-basic-input");
    await page.type("ne");
    await opened(page, "cb-basic-content");
    await page.settle();
    assert.deepEqual(await shown(page, "cb-basic-content"), ["Next.js"]);
    assert.equal(await attr(page, "#cb-basic-input", "aria-expanded"), "true");
    assert.equal(await attr(page, "#cb-basic-content", "data-side"), "bottom");
    const g = await rect(page, "#cb-basic-input");
    const grp = await page.eval(() => document.getElementById("cb-basic-input").closest("[data-slot=input-group]").getBoundingClientRect().bottom);
    const c = await rect(page, "#cb-basic-content");
    assert.near(c.top, grp + 6 - 1, 1.5, "sideOffset 6 below the input");
    assert.near(c.left, g.left, 1, "align start");
    assert.near(c.width, g.width + 28, 1, "min-w: anchor width + spacing(7)");
    await page.type("zz");
    assert.deepEqual(await shown(page, "cb-basic-content"), []);
    assert.equal(await attr(page, "#cb-basic-content", "data-empty"), "");
    assert.equal(await page.eval(() => getComputedStyle(document.querySelector("#cb-basic-content [data-slot=combobox-empty]")).display), "flex", "empty state shown");
  },

  "keyboard: ↓ opens on the first, arrows Home End move, Enter selects, Escape closes and keeps it": async ({ page, assert }) => {
    await page.eval(() => {
      window.__v = [];
      document.addEventListener("castanet:value-change", (e) => window.__v.push([e.target.id, e.detail.value]));
    });
    await focusOn(page, "#cb-basic-input");
    await page.press("ArrowDown");
    await opened(page, "cb-basic-content");
    assert.equal(await highlighted(page, "cb-basic-content"), "Next.js");
    const active = await page.eval(() => document.getElementById(document.getElementById("cb-basic-input").getAttribute("aria-activedescendant")).textContent);
    assert.equal(active, "Next.js", "aria-activedescendant follows the highlight");
    await page.press("ArrowDown");
    assert.equal(await highlighted(page, "cb-basic-content"), "SvelteKit");
    await page.press("End");
    assert.equal(await highlighted(page, "cb-basic-content"), "Astro");
    await page.press("ArrowDown");
    assert.equal(await highlighted(page, "cb-basic-content"), "Astro", "no wrap");
    await page.press("Home");
    await page.press("ArrowDown");
    await page.press("ArrowDown");
    await page.press("Enter");
    await closed(page, "cb-basic-content");
    assert.equal(await val(page, "#cb-basic-input"), "Nuxt.js");
    assert.equal(await focused(page), "#cb-basic-input");
    assert.deepEqual(await page.eval(() => window.__v), [["cb-basic", "nuxt"]]);
    assert.equal(await attr(page, '#cb-basic-content [data-value="nuxt"]', "aria-selected"), "true");
    await page.press("ArrowDown");
    await opened(page, "cb-basic-content");
    assert.equal(await highlighted(page, "cb-basic-content"), "Nuxt.js", "re-opens on the selected item");
    assert.equal((await shown(page, "cb-basic-content")).length, 5, "the selection's own text doesn't filter");
    await page.type("x");
    await page.press("Escape");
    await closed(page, "cb-basic-content");
    assert.equal(await val(page, "#cb-basic-input"), "Nuxt.js", "Escape restores the selected text");
  },

  "pointer: chevron toggles, hover highlights, click selects, pointer down outside closes": async ({ page, assert }) => {
    const btn = "#cb-basic [data-slot=input-group-button]";
    await page.click(btn);
    await opened(page, "cb-basic-content");
    assert.equal(await focused(page), "#cb-basic-input", "focus goes to the input");
    await hoverItem(page, '#cb-basic-content [data-value="remix"]');
    assert.equal(await highlighted(page, "cb-basic-content"), "Remix");
    await clickItem(page, '#cb-basic-content [data-value="remix"]');
    await closed(page, "cb-basic-content");
    assert.equal(await val(page, "#cb-basic-input"), "Remix");
    await page.click(btn);
    await opened(page, "cb-basic-content");
    await page.click(btn);
    await closed(page, "cb-basic-content");
    await page.click("#cb-basic-input");
    await opened(page, "cb-basic-content");
    await page.click({ x: 1000, y: 300 });
    await closed(page, "cb-basic-content");
    assert.equal(await attr(page, "#cb-basic-input", "aria-expanded"), "false");
  },

  "Tab closes; the animation runs on close": async ({ page, assert }) => {
    await focusOn(page, "#cb-basic-input");
    await page.press("ArrowDown");
    await opened(page, "cb-basic-content");
    await page.settle();
    await page.press("Tab");
    assert.equal(await attr(page, "#cb-basic-content", "data-closed"), "");
    assert.ok((await page.eval(() => document.getElementById("cb-basic-content").getAnimations().length)) > 0, "exit animation");
    await closed(page, "cb-basic-content");
  },

  "clear button: default value shown, clear empties it and hides itself": async ({ page, assert }) => {
    assert.equal(await val(page, "#cb-clear-input"), "Remix");
    assert.deepEqual(await hidden(page, "cb-clear"), ["remix"]);
    const trigger = await page.eval(() => getComputedStyle(document.querySelector("#cb-clear [data-slot=input-group-button]")).display);
    assert.equal(trigger, "none", "the clear button replaces the chevron");
    await page.click("#cb-clear [data-slot=combobox-clear]");
    assert.equal(await val(page, "#cb-clear-input"), "");
    assert.deepEqual(await hidden(page, "cb-clear"), []);
    assert.equal(await attr(page, "#cb-clear [data-slot=combobox-clear]", "hidden"), "");
    assert.equal(await focused(page), "#cb-clear-input");
  },

  "auto highlight: typing highlights the first match; disabled items are skipped": async ({ page, assert }) => {
    await focusOn(page, "#cb-auto-input");
    await page.type("u");
    await opened(page, "cb-auto-content");
    assert.deepEqual(await shown(page, "cb-auto-content"), ["Nuxt.js"]);
    assert.equal(await highlighted(page, "cb-auto-content"), "Nuxt.js");
    await page.press("Backspace");
    await page.press("Home");
    await page.press("ArrowDown");
    assert.equal(await highlighted(page, "cb-auto-content"), "Nuxt.js", "SvelteKit (disabled) skipped");
    await clickItem(page, '#cb-auto-content [data-value="svelte"]');
    assert.equal(await isOpen(page, "cb-auto-content"), true, "clicking a disabled item does nothing");
  },

  "multiple: chips mirror the value, toggling keeps it open, Backspace and X remove": async ({ page, assert }) => {
    const chips = () => page.eval(() => [...document.querySelectorAll("#cb-chips-box > [data-slot=combobox-chip]")].map((c) => c.textContent.trim()));
    assert.deepEqual(await chips(), ["Next.js", "Astro"], "the missing chip is created from the value");
    assert.deepEqual(await hidden(page, "cb-chips"), ["next", "astro"]);
    await page.click("#cb-chips-input");
    await opened(page, "cb-chips-content");
    await page.settle();
    const box = await rect(page, "#cb-chips-box");
    const c = await rect(page, "#cb-chips-content");
    assert.near(c.left, box.left, 1, "anchored to the chips box");
    assert.near(c.width, box.width, 1, "data-chips: min-w is the anchor width");
    assert.equal(await attr(page, '#cb-chips-content [data-value="astro"]', "aria-selected"), "true");
    await page.type("rem");
    await page.press("ArrowDown");
    await page.press("Enter");
    assert.deepEqual(await chips(), ["Next.js", "Astro", "Remix"]);
    assert.equal(await val(page, "#cb-chips-input"), "", "input cleared after a pick");
    assert.equal(await isOpen(page, "cb-chips-content"), true, "stays open");
    await clickItem(page, '#cb-chips-content [data-value="astro"]');
    assert.deepEqual(await chips(), ["Next.js", "Remix"], "clicking a selected item removes it");
    await page.press("Backspace");
    assert.deepEqual(await chips(), ["Next.js"]);
    await page.click('#cb-chips-box [data-value="next"] [data-slot=combobox-chip-remove]');
    assert.deepEqual(await chips(), []);
    assert.deepEqual(await hidden(page, "cb-chips"), []);
    assert.equal(await attr(page, "#cb-chips-box [data-slot=combobox-hidden-input]", "name"), null);
  },

  "groups: accent-insensitive filter hides empty groups and separators": async ({ page, assert }) => {
    await focusOn(page, "#cb-groups-input");
    await page.type("sao");
    await opened(page, "cb-groups-content");
    assert.deepEqual(await shown(page, "cb-groups-content"), ["São Paulo (GMT-3)"]);
    const vis = await page.eval(() => ({
      groups: [...document.querySelectorAll("#cb-groups-content [data-slot=combobox-group]")].map((g) => !g.hidden),
      seps: [...document.querySelectorAll("#cb-groups-content [data-slot=combobox-separator]")].map((s) => !s.hidden),
    }));
    assert.deepEqual(vis, { groups: [true, false, false], seps: [false, false] });
  },

  "button trigger: opens with focus in the popup search, Enter picks, Value shows it": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.querySelector("#cb-trigger [data-slot=combobox-value]").textContent), "Select a country");
    await page.click("#cb-trigger-button");
    await opened(page, "cb-trigger-content");
    await page.settle();
    assert.equal(await focused(page), "#cb-trigger-search");
    assert.equal(await attr(page, "#cb-trigger-button", "aria-expanded"), "true");
    const t = await rect(page, "#cb-trigger-button");
    const c = await rect(page, "#cb-trigger-content");
    assert.near(c.left, t.left, 1, "anchored to the trigger");
    assert.near(c.top, t.bottom + 6, 1);
    const searchH = await page.eval(() => document.getElementById("cb-trigger-search").closest("[data-slot=input-group]").getBoundingClientRect().height);
    assert.equal(searchH, 32, "the input group inside the popup is h-8");
    await page.type("pol");
    assert.deepEqual(await shown(page, "cb-trigger-content"), ["Poland"]);
    await page.press("ArrowDown");
    await page.press("Enter");
    await closed(page, "cb-trigger-content");
    assert.equal(await page.eval(() => document.querySelector("#cb-trigger [data-slot=combobox-value]").textContent), "Poland");
    assert.equal(await focused(page), "#cb-trigger-button");
    await page.press("ArrowDown");
    await opened(page, "cb-trigger-content");
    assert.equal(await val(page, "#cb-trigger-search"), "", "search starts empty");
    assert.equal(await highlighted(page, "cb-trigger-content"), "Poland");
    await page.press("Escape");
    await closed(page, "cb-trigger-content");
    assert.equal(await focused(page), "#cb-trigger-button");
  },

  "disabled: input and chevron disabled, nothing opens": async ({ page, assert }) => {
    const d = await page.eval(() => {
      const input = document.querySelector('[data-slot=combobox][data-disabled] [data-combobox-input]');
      const btn = input.closest("[data-slot=input-group]").querySelector("button");
      return [input.disabled, btn.disabled];
    });
    assert.deepEqual(d, [true, true]);
    await page.click('[data-slot=combobox][data-disabled] [data-slot=input-group]');
    await page.settle();
    assert.equal(await isOpen(page, "cb-disabled-content"), false);
  },

  "form: the hidden input submits the value": async ({ page, assert }) => {
    await focusOn(page, "#cb-form-input");
    await page.type("sv");
    await page.press("ArrowDown");
    await page.press("Enter");
    assert.equal(await page.eval(() => new FormData(document.getElementById("cb-form")).get("fw")), "svelte");
    assert.equal(await val(page, "#cb-form-input"), "SvelteKit");
  },

  "re-init is idempotent": async ({ page, assert }) => {
    await page.eval(() => window.Castanet.init(document));
    await focusOn(page, "#cb-basic-input");
    await page.press("ArrowDown");
    await opened(page, "cb-basic-content");
    await page.press("ArrowDown");
    assert.equal(await highlighted(page, "cb-basic-content"), "SvelteKit");
    const chips = await page.eval(() => document.querySelectorAll("#cb-chips-box > [data-slot=combobox-chip]").length);
    assert.equal(chips, 2);
  },
};
