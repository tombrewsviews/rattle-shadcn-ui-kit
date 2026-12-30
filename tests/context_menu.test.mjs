// Context Menu: opens at the pointer on right click (and keyboard contextmenu), menu keyboard
// (APG menu), submenu, checkbox/radio items, select/close/refocus, dismissal, flip near the
// viewport edge, disabled trigger, idempotent init.
import { attr, focused, focusedText, isShown, rect } from "./lib/dom.mjs";

async function rightClick(page, target, dx = 0, dy = 0) {
  let { x, y } = typeof target === "string" ? await page.center(target) : target;
  x += dx;
  y += dy;
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "right", buttons: 2, clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "right", buttons: 0, clickCount: 1 });
  return { x, y };
}
const opened = (page, id) => page.until((m) => document.getElementById(m).matches(":popover-open"), { message: `${id} did not open` }, id);
const closed = (page, id) => page.until((m) => !document.getElementById(m).matches(":popover-open"), { message: `${id} stayed open` }, id);

export default {
  "right click opens at the pointer (right, start, +2px) and focuses the menu": async ({ page, assert }) => {
    const p = await rightClick(page, "#area-demo", -60, -20);
    await opened(page, "menu-demo");
    await page.settle();
    const m = await rect(page, "#menu-demo");
    assert.near(m.left, p.x + 2, 1);
    assert.near(m.top, p.y, 1);
    assert.equal(await attr(page, "#menu-demo", "data-side"), "right");
    assert.equal(await attr(page, "#menu-demo", "data-state"), "open");
    assert.equal(await attr(page, "#area-demo", "data-state"), "open");
    assert.equal(await focused(page), "#menu-demo");
    assert.equal(await attr(page, "#menu-demo", "role"), "menu");
  },

  "keyboard in the menu: arrows (no wrap), disabled skipped, typeahead, Escape closes": async ({ page, assert }) => {
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Back⌘[");
    await page.press("ArrowUp");
    assert.equal(await focusedText(page), "Back⌘[", "no wrap");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Reload⌘R", "Forward (disabled) is skipped");
    await page.press("End");
    assert.equal(await focusedText(page), "Colm Tuite");
    await page.press("Home");
    await page.press("s");
    assert.equal(await focusedText(page), "Show Bookmarks");
    await page.press("Escape");
    await closed(page, "menu-demo");
    assert.equal(await attr(page, "#area-demo", "data-state"), "closed");
  },

  "submenu: → opens on its first item, beside the trigger; ← closes it": async ({ page, assert }) => {
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.press("m");
    assert.equal(await focused(page), "#sub-tools");
    await page.press("ArrowRight");
    await opened(page, "menu-tools");
    await page.settle();
    assert.equal(await focusedText(page), "Save Page...");
    assert.equal(await attr(page, "#sub-tools", "aria-expanded"), "true");
    const st = await rect(page, "#sub-tools");
    const sc = await rect(page, "#menu-tools");
    assert.near(sc.left, st.right, 1);
    assert.near(sc.top, st.top - 5, 1);
    await page.press("ArrowLeft");
    await closed(page, "menu-tools");
    assert.equal(await focused(page), "#sub-tools");
    assert.equal(await isShown(page, "#menu-demo"), true);
  },

  "hovering the sub trigger opens the submenu; Escape closes everything": async ({ page, assert }) => {
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.settle();
    await page.hover("#sub-tools");
    await opened(page, "menu-tools");
    await page.press("Escape");
    await closed(page, "menu-demo");
    assert.equal(await isShown(page, "#menu-tools"), false);
  },

  "selecting fires castanet:select and closes; checkbox and radio items update": async ({ page, assert }) => {
    await page.eval(() => {
      window.__sel = [];
      document.addEventListener("castanet:select", (e) => window.__sel.push(e.target.textContent));
    });
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.settle();
    await page.click("#check-urls");
    await closed(page, "menu-demo");
    assert.equal(await attr(page, "#check-urls", "aria-checked"), "true");
    assert.equal(await attr(page, "#check-urls", "data-state"), "checked");
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.settle();
    await page.click("#radio-colm");
    await closed(page, "menu-demo");
    assert.equal(await attr(page, "#radio-colm", "aria-checked"), "true");
    assert.equal(await attr(page, "#radio-pedro", "aria-checked"), "false");
    assert.deepEqual(await page.eval(() => window.__sel), ["Show Full URLs", "Colm Tuite"]);
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.settle();
    await page.click("#item-forward");
    assert.equal(await isShown(page, "#menu-demo"), true, "a disabled item does nothing");
  },

  "pointerdown outside closes; a second right click reopens at the new point": async ({ page, assert }) => {
    await rightClick(page, "#area-demo", -100, -40);
    await opened(page, "menu-demo");
    await page.settle();
    const p2 = await rightClick(page, "#area-demo", -140, 50);
    await page.until(() => document.getElementById("menu-demo").dataset.state === "open");
    await page.settle();
    const m = await rect(page, "#menu-demo");
    assert.near(m.left, p2.x + 2, 1);
    assert.near(m.top, p2.y, 1);
    await page.click({ x: 1200, y: 20 });
    await closed(page, "menu-demo");
  },

  "only one context menu is open at a time": async ({ page }) => {
    await rightClick(page, "#row-0", -150, 0);
    await opened(page, "menu-row-0");
    await page.settle();
    await rightClick(page, "#row-2", 200, 0);
    await opened(page, "menu-row-2");
    await closed(page, "menu-row-0");
  },

  "keyboard contextmenu (Shift+F10 / Menu key) opens at the trigger on the first item and refocuses it": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("area-icons").focus());
    await page.eval(() => document.getElementById("area-icons").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 0, clientX: 0, clientY: 0 })));
    await opened(page, "menu-icons");
    await page.settle();
    assert.equal(await focused(page), "#item-new");
    const t = await rect(page, "#area-icons");
    const m = await rect(page, "#menu-icons");
    assert.near(m.left, t.left + 2, 1);
    assert.near(m.top, t.top, 1);
    await page.press("Escape");
    await closed(page, "menu-icons");
    assert.equal(await focused(page), "#area-icons", "focus goes back");
  },

  "Tab closes the menu": async ({ page }) => {
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.press("Tab");
    await closed(page, "menu-demo");
  },

  "flips to the left and clamps near the viewport edge": async ({ page, assert }) => {
    const vw = await page.eval(() => document.documentElement.clientWidth);
    await page.eval(() => {
      const a = document.getElementById("area-demo");
      a.style.position = "fixed";
      a.style.right = "0px";
      a.style.top = "200px";
    });
    const p = await rightClick(page, { x: vw - 10, y: 220 });
    await opened(page, "menu-demo");
    await page.settle();
    assert.equal(await attr(page, "#menu-demo", "data-side"), "left");
    const m = await rect(page, "#menu-demo");
    assert.near(m.right, p.x - 2, 1);
  },

  "disabled trigger leaves the native menu (event not prevented)": async ({ page, assert }) => {
    const prevented = await page.eval(() => {
      const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX: 10, clientY: 10 });
      document.getElementById("area-disabled").dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    assert.equal(prevented, false);
    assert.equal(await isShown(page, "#menu-disabled"), false);
  },

  "per-row menus in a list": async ({ page, assert }) => {
    await rightClick(page, "#row-1");
    await opened(page, "menu-row-1");
    assert.equal(await page.eval(() => document.querySelector("#menu-row-1 [data-slot='context-menu-label']").textContent), "roadmap.md");
    assert.equal(await isShown(page, "#menu-row-0"), false);
  },

  "touch long-press (700ms) opens once at the touch point; a platform contextmenu cancels the timer": async ({ page, assert }) => {
    await page.eval(() => {
      window.__opens = 0;
      document.getElementById("menu-demo").addEventListener("castanet:open", () => window.__opens++);
    });
    await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
    const t = await page.center("#area-demo");
    await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: t.x, y: t.y }] });
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(await isShown(page, "#menu-demo"), false, "not before 700ms");
    await new Promise((r) => setTimeout(r, 500));
    await opened(page, "menu-demo");
    await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.settle();
    const m = await rect(page, "#menu-demo");
    assert.near(m.left, t.x + 2, 1);
    assert.near(m.top, t.y, 1);
    await page.press("Escape");
    await closed(page, "menu-demo");
    // A platform long-press also fires contextmenu (Android): it opens the menu and the pending
    // 700ms timer must not reopen it.
    await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: t.x, y: t.y }] });
    await page.eval(() => document.getElementById("area-demo").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 0, clientX: 300, clientY: 300 })));
    await opened(page, "menu-demo");
    await new Promise((r) => setTimeout(r, 900));
    await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    assert.equal(await page.eval(() => window.__opens), 2, "one open per gesture");
  },

  "Castanet.init is idempotent": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(); Castanet.init(document.body); });
    await rightClick(page, "#area-demo");
    await opened(page, "menu-demo");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Back⌘[", "one step, not two");
  },
};
