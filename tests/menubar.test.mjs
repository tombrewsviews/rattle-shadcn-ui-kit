// Menubar: APG menubar keyboard (roving tab stop, ← → between triggers, ↓/Enter/Space/↑ open,
// ← → inside a menu switch menus), pointer (click toggles, hover switches while open),
// placement (align start, -4 / +8), submenus, checkbox/radio items, dismissal, idempotent init.
import { attr, focused, focusedText, isShown, rect, style } from "./lib/dom.mjs";

const opened = (page, id) => page.until((m) => document.getElementById(m).matches(":popover-open"), { message: `${id} did not open` }, id);
const closed = (page, id) => page.until((m) => !document.getElementById(m).matches(":popover-open"), { message: `${id} stayed open` }, id);
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);

export default {
  "markup: role=menubar, triggers are menuitems with one tab stop": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const bar = document.getElementById("menubar-demo");
      const t = [...bar.querySelectorAll('[data-slot="menubar-trigger"]')];
      return {
        role: bar.getAttribute("role"),
        roles: t.map((x) => x.getAttribute("role")),
        popup: t.map((x) => x.getAttribute("aria-haspopup")),
        tab: t.map((x) => x.tabIndex),
        controls: t.map((x) => x.getAttribute("aria-controls")),
      };
    });
    assert.equal(m.role, "menubar");
    assert.deepEqual(m.roles, ["menuitem", "menuitem", "menuitem", "menuitem"]);
    assert.deepEqual(m.popup, ["menu", "menu", "menu", "menu"]);
    assert.deepEqual(m.tab, [0, -1, -1, -1]);
    assert.deepEqual(m.controls, ["menu-file", "menu-edit", "menu-view", "menu-profiles"]);
    assert.equal(await attr(page, "#menu-file", "aria-labelledby"), "trigger-file");
  },

  "looks: 36px bar with border and shadow, 8px under the trigger, 4px left of it": async ({ page, assert }) => {
    const bar = await rect(page, "#menubar-demo");
    assert.equal(bar.height, 36);
    assert.equal(await style(page, "#menubar-demo", "border-top-width"), "1px");
    await page.click("#trigger-file");
    await opened(page, "menu-file");
    await page.settle();
    const t = await rect(page, "#trigger-file");
    const m = await rect(page, "#menu-file");
    assert.near(m.top, t.bottom + 8, 1);
    assert.near(m.left, t.left - 4, 1);
    assert.ok(m.width >= 192, "min-w-[12rem]");
    assert.equal(await attr(page, "#trigger-file", "data-state"), "open");
    assert.notEqual(await style(page, "#trigger-file", "background-color"), "rgba(0, 0, 0, 0)", "open trigger is accented");
  },

  "bar keyboard: ← → move focus with wrap, Home/End; disabled trigger skipped": async ({ page, assert }) => {
    await focusOn(page, "#trigger-file");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#trigger-edit");
    assert.equal(await attr(page, "#trigger-edit", "tabindex"), "0");
    assert.equal(await attr(page, "#trigger-file", "tabindex"), "-1");
    await page.press("ArrowLeft");
    await page.press("ArrowLeft");
    assert.equal(await focused(page), "#trigger-profiles", "wraps");
    await page.press("Home");
    assert.equal(await focused(page), "#trigger-file");
    await page.press("End");
    assert.equal(await focused(page), "#trigger-profiles");
    await focusOn(page, "#trigger-account");
    await page.press("ArrowRight");
    assert.equal(await focused(page), "#trigger-help", "the disabled trigger is skipped");
  },

  "↓ / Enter / Space open on the first item, ↑ on the last; Escape refocuses the trigger": async ({ page, assert }) => {
    await focusOn(page, "#trigger-file");
    await page.press("ArrowDown");
    await opened(page, "menu-file");
    assert.equal(await focusedText(page), "New Tab⌘T");
    await page.press("Escape");
    await closed(page, "menu-file");
    assert.equal(await focused(page), "#trigger-file");
    await page.press("Enter");
    await opened(page, "menu-file");
    assert.equal(await focusedText(page), "New Tab⌘T");
    await page.press("Escape");
    await closed(page, "menu-file");
    await page.press("ArrowUp");
    await opened(page, "menu-file");
    assert.equal(await focusedText(page), "Print...⌘P");
    await page.press("Escape");
    await closed(page, "menu-file");
    await page.press(" ");
    await page.until(() => document.getElementById("menu-file").dataset.state === "open");
    await page.settle();
    assert.equal(await isShown(page, "#menu-file"), true, "the keyup's click did not close it again");
  },

  "in a menu: ↓ skips disabled, → opens a submenu, ← closes it, then ← / → switch menus": async ({ page, assert }) => {
    await focusOn(page, "#trigger-file");
    await page.press("ArrowDown");
    await opened(page, "menu-file");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "New Window⌘N");
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#sub-share", "New Incognito Window (disabled) is skipped");
    await page.press("ArrowRight");
    await opened(page, "menu-sub-share");
    await page.settle();
    assert.equal(await focusedText(page), "Email link");
    const st = await rect(page, "#sub-share");
    const sc = await rect(page, "#menu-sub-share");
    assert.near(sc.left, st.right, 1);
    await page.press("ArrowLeft");
    await closed(page, "menu-sub-share");
    assert.equal(await focused(page), "#sub-share");
    await page.press("ArrowLeft");
    await opened(page, "menu-profiles");
    await closed(page, "menu-file");
    assert.equal(await focusedText(page), "Andy", "← from the first menu wraps to the last, on its first item");
    await page.press("ArrowRight");
    await opened(page, "menu-file");
    assert.equal(await focusedText(page), "New Tab⌘T");
    await page.press("ArrowRight");
    await opened(page, "menu-edit");
    assert.equal(await attr(page, "#trigger-edit", "tabindex"), "0", "the tab stop follows");
  },

  "click toggles; while open, hovering another trigger switches menus": async ({ page, assert }) => {
    await page.click("#trigger-edit");
    await opened(page, "menu-edit");
    assert.equal(await focused(page), "#menu-edit");
    await page.hover("#trigger-view");
    await opened(page, "menu-view");
    await closed(page, "menu-edit");
    await page.click("#trigger-view");
    await closed(page, "menu-view");
    await page.hover("#trigger-profiles");
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(await isShown(page, "#menu-profiles"), false, "hover alone does not open when nothing is open");
  },

  "after a keyboard open, closing by a pointerdown outside leaves the next click working": async ({ page, assert }) => {
    await focusOn(page, "#trigger-file");
    await page.press("Enter");
    await opened(page, "menu-file");
    await page.click({ x: 1200, y: 880 });
    await closed(page, "menu-file");
    await page.settle();
    await page.click("#trigger-file");
    await opened(page, "menu-file");
    assert.equal(await attr(page, "#trigger-file", "aria-expanded"), "true");
  },

  "closes at once (no exit animation upstream) on a pointerdown outside": async ({ page, assert }) => {
    await page.click("#trigger-file");
    await opened(page, "menu-file");
    await page.click({ x: 1200, y: 880 });
    assert.equal(await isShown(page, "#menu-file"), false);
    assert.equal(await attr(page, "#trigger-file", "aria-expanded"), "false");
  },

  "checkbox and radio items; selecting closes and refocuses the trigger": async ({ page, assert }) => {
    await focusOn(page, "#trigger-view");
    await page.press("Enter");
    await opened(page, "menu-view");
    await page.press("Enter");
    await closed(page, "menu-view");
    assert.equal(await attr(page, "#check-bookmarks-bar", "aria-checked"), "true");
    assert.equal(await focused(page), "#trigger-view");
    await page.click("#trigger-profiles");
    await opened(page, "menu-profiles");
    await page.settle();
    await page.click("#radio-luis");
    await closed(page, "menu-profiles");
    assert.equal(await attr(page, "#radio-luis", "aria-checked"), "true");
    assert.equal(await attr(page, "#radio-benoit", "aria-checked"), "false");
    assert.equal(await page.eval(() => getComputedStyle(document.querySelector("#radio-benoit .cn-menubar-item-indicator")).visibility), "hidden");
  },

  "destructive item colour and align end": async ({ page, assert }) => {
    await page.click("#trigger-account");
    await opened(page, "menu-account");
    const red = await style(page, "#item-sign-out", "color");
    const normal = await style(page, "#menu-account [data-variant='default']", "color");
    assert.notEqual(red, normal);
    await page.press("Escape");
    await closed(page, "menu-account");
    await page.click("#trigger-help");
    await opened(page, "menu-help");
    await page.settle();
    const t = await rect(page, "#trigger-help");
    const m = await rect(page, "#menu-help");
    assert.near(m.right, t.right, 1);
  },

  "disabled trigger does not open": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("trigger-disabled").click());
    assert.equal(await attr(page, "#trigger-disabled", "data-state"), "closed");
  },

  "Castanet.init is idempotent": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(); Castanet.init(document.body); });
    await page.click("#trigger-file");
    await opened(page, "menu-file");
    await page.settle();
    assert.equal(await isShown(page, "#menu-file"), true, "one click still opens (no double toggle)");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "New Tab⌘T");
  },
};
