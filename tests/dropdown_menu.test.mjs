// Dropdown Menu: popover + js/dropdown_menu.js.
import { attr, focused, focusedText, isShown, rect } from "./lib/dom.mjs";

const openByClick = async (page, trigger, menu) => {
  await page.click(trigger);
  await page.until((m) => document.getElementById(m).matches(":popover-open"), {}, menu);
  await page.settle();
};
const isClosed = (page, menu) =>
  page.until((m) => !document.getElementById(m).matches(":popover-open"), { message: `${menu} stayed open` }, menu);
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);

export default {
  "click opens below the trigger (align start, offset 4); Escape closes and refocuses": async ({ page, assert }) => {
    await openByClick(page, "#trigger-account", "menu-account");
    assert.equal(await attr(page, "#trigger-account", "aria-expanded"), "true");
    assert.equal(await attr(page, "#trigger-account", "data-state"), "open");
    assert.equal(await attr(page, "#menu-account", "data-side"), "bottom");
    const t = await rect(page, "#trigger-account");
    const m = await rect(page, "#menu-account");
    assert.near(m.top, t.bottom + 4, 1);
    assert.near(m.left, t.left, 1);
    assert.equal(await focused(page), "#menu-account", "a pointer open focuses the menu itself");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Profile⇧⌘P");
    await page.press("Escape");
    await isClosed(page, "menu-account");
    assert.equal(await focused(page), "#trigger-account");
    assert.equal(await attr(page, "#trigger-account", "aria-expanded"), "false");
  },

  "keyboard: Enter opens on the first item; arrows, Home, End; disabled items are skipped": async ({ page, assert }) => {
    await focusOn(page, "#trigger-account");
    await page.press("Enter");
    await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
    assert.equal(await focusedText(page), "Profile⇧⌘P");
    await page.press("ArrowUp");
    assert.equal(await focusedText(page), "Profile⇧⌘P", "no wrap at the top");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Billing⌘B");
    await page.press("End");
    assert.equal(await focusedText(page), "Log out⇧⌘Q");
    await page.press("ArrowUp");
    assert.equal(await focusedText(page), "Support", "API (disabled) is skipped");
    await page.press("Home");
    assert.equal(await focusedText(page), "Profile⇧⌘P");
  },

  "keyboard: ArrowUp on the trigger opens on the last item; Space opens too": async ({ page, assert }) => {
    await focusOn(page, "#trigger-account");
    await page.press("ArrowUp");
    await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
    assert.equal(await focusedText(page), "Log out⇧⌘Q");
    await page.press("Escape");
    await isClosed(page, "menu-account");
    await page.press(" ");
    await page.until(() => document.getElementById("menu-account").dataset.state === "open");
    await page.settle();
    assert.equal(await focusedText(page), "Profile⇧⌘P");
    assert.equal(await isShown(page, "#menu-account"), true, "the keyup's click did not close it again");
  },

  "typeahead": async ({ page, assert }) => {
    await focusOn(page, "#trigger-account");
    await page.press("Enter");
    await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
    await page.press("s");
    assert.equal(await focusedText(page), "Settings⌘S");
    await page.press("s");
    assert.equal(await focusedText(page), "Support");
    await new Promise((r) => setTimeout(r, 1100));
    await page.type("ne");
    assert.equal(await focusedText(page), "New Team⌘+T");
  },

  "submenu: ArrowRight opens on its first item, ArrowLeft closes it": async ({ page, assert }) => {
    await focusOn(page, "#trigger-account");
    await page.press("Enter");
    await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
    await page.press("i");
    assert.equal(await focusedText(page), "Invite users");
    await page.press("ArrowRight");
    const sub = '[data-slot="dropdown-menu-sub-content"]';
    await page.until((s) => document.querySelector(s).matches(":popover-open"), {}, sub);
    await page.settle();
    assert.equal(await focusedText(page), "Email");
    assert.equal(await page.eval(() => document.querySelector('[data-slot="dropdown-menu-sub-trigger"]').getAttribute("aria-expanded")), "true");
    const st = await rect(page, '[data-slot="dropdown-menu-sub-trigger"]');
    const sc = await rect(page, sub);
    assert.near(sc.left, st.right, 1, `opens to the right: ${JSON.stringify([st, sc])}`);
    assert.near(sc.top, st.top - 5, 1, "first item lines up with the trigger");
    await page.press("ArrowDown");
    assert.equal(await focusedText(page), "Message");
    await page.press("ArrowLeft");
    await page.until((s) => !document.querySelector(s).matches(":popover-open"), {}, sub);
    assert.equal(await focusedText(page), "Invite users");
    assert.equal(await isShown(page, "#menu-account"), true, "the parent stays open");
  },

  "submenu: hover opens it, Escape inside closes the whole menu": async ({ page, assert }) => {
    await openByClick(page, "#trigger-account", "menu-account");
    await page.hover('[data-slot="dropdown-menu-sub-trigger"]');
    const sub = '[data-slot="dropdown-menu-sub-content"]';
    await page.until((s) => document.querySelector(s).matches(":popover-open"), {}, sub);
    await page.hover(`${sub} [role="menuitem"]`);
    assert.equal(await focusedText(page), "Email");
    await page.press("Escape");
    await isClosed(page, "menu-account");
    assert.equal(await page.eval((s) => document.querySelector(s).matches(":popover-open"), sub), false);
    assert.equal(await focused(page), "#trigger-account");
  },

  "selecting an item fires castanet:select, closes, refocuses the trigger": async ({ page, assert }) => {
    await page.eval(() => {
      window.__selected = [];
      document.addEventListener("castanet:select", (e) => window.__selected.push(e.target.textContent));
    });
    await focusOn(page, "#trigger-account");
    await page.press("Enter");
    await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
    await page.press("ArrowDown");
    await page.press("Enter");
    await isClosed(page, "menu-account");
    assert.deepEqual(await page.eval(() => window.__selected), ["Billing⌘B"]);
    assert.equal(await focused(page), "#trigger-account");
    await openByClick(page, "#trigger-account", "menu-account");
    await page.click('#menu-account [aria-disabled="true"]');
    assert.equal(await isShown(page, "#menu-account"), true, "a disabled item does nothing");
  },

  "checkbox items toggle": async ({ page, assert }) => {
    await openByClick(page, "#trigger-checks", "menu-checks");
    assert.equal(await attr(page, "#check-status", "aria-checked"), "true");
    assert.equal(await attr(page, "#check-panel", "aria-checked"), "false");
    assert.equal(await page.eval(() => getComputedStyle(document.querySelector("#check-panel .cn-dropdown-menu-item-indicator")).visibility), "hidden");
    await page.click("#check-panel");
    await isClosed(page, "menu-checks");
    assert.equal(await attr(page, "#check-panel", "aria-checked"), "true");
    assert.equal(await attr(page, "#check-panel", "data-state"), "checked");
    await openByClick(page, "#trigger-checks", "menu-checks");
    await page.eval(() => document.getElementById("check-status").focus());
    await page.press(" ");
    assert.equal(await attr(page, "#check-status", "aria-checked"), "false");
  },

  "radio items: one checked per group": async ({ page, assert }) => {
    await openByClick(page, "#trigger-radios", "menu-radios");
    await page.click("#radio-top");
    await isClosed(page, "menu-radios");
    assert.equal(await attr(page, "#radio-top", "aria-checked"), "true");
    assert.equal(await attr(page, "#radio-bottom", "aria-checked"), "false");
    assert.equal(await attr(page, "#radio-bottom", "data-state"), "unchecked");
  },

  "a pointerdown outside closes; clicking the trigger again closes": async ({ page, assert }) => {
    await openByClick(page, "#trigger-account", "menu-account");
    await page.click({ x: 1200, y: 880 });
    await isClosed(page, "menu-account");
    await openByClick(page, "#trigger-account", "menu-account");
    await page.click("#trigger-account");
    await isClosed(page, "menu-account");
  },

  "after a keyboard open, closing by pointer leaves the next trigger click working": async ({ page, assert }) => {
    for (const close of ["outside", "item"]) {
      await focusOn(page, "#trigger-account");
      await page.press("Enter");
      await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
      await page.settle();
      if (close === "outside") await page.click({ x: 1200, y: 880 });
      else await page.click("#menu-account [role=menuitem]:not([data-disabled])");
      await isClosed(page, "menu-account");
      await page.settle();
      await openByClick(page, "#trigger-account", "menu-account");
      assert.equal(await attr(page, "#trigger-account", "aria-expanded"), "true", `reopens after closing by ${close}`);
      await page.press("Escape");
      await isClosed(page, "menu-account");
    }
  },

  "Tab closes the menu": async ({ page }) => {
    await openByClick(page, "#trigger-account", "menu-account");
    await page.press("Tab");
    await isClosed(page, "menu-account");
  },

  "only one root menu is open at a time": async ({ page, assert }) => {
    await openByClick(page, "#trigger-checks", "menu-checks");
    await openByClick(page, "#trigger-radios", "menu-radios");
    await isClosed(page, "menu-checks");
    assert.equal(await isShown(page, "#menu-radios"), true);
  },

  "sides and alignments": async ({ page, assert }) => {
    for (const side of ["top", "right", "bottom", "left"]) {
      await openByClick(page, `#trigger-side-${side}`, `menu-side-${side}`);
      const t = await rect(page, `#trigger-side-${side}`);
      const m = await rect(page, `#menu-side-${side}`);
      assert.equal(await attr(page, `#menu-side-${side}`, "data-side"), side);
      if (side === "top") assert.near(m.bottom, t.top - 4, 1);
      if (side === "bottom") assert.near(m.top, t.bottom + 4, 1);
      if (side === "right") assert.near(m.left, t.right + 4, 1);
      if (side === "left") assert.near(m.right, t.left - 4, 1);
      await page.press("Escape");
      await isClosed(page, `menu-side-${side}`);
    }
    for (const align of ["start", "center", "end"]) {
      await openByClick(page, `#trigger-align-${align}`, `menu-align-${align}`);
      const t = await rect(page, `#trigger-align-${align}`);
      const m = await rect(page, `#menu-align-${align}`);
      if (align === "start") assert.near(m.left, t.left, 1);
      if (align === "center") assert.near(m.left + m.width / 2, t.left + t.width / 2, 1);
      if (align === "end") assert.near(m.right, t.right, 1);
      await page.press("Escape");
      await isClosed(page, `menu-align-${align}`);
    }
  },

  "flips to the top when there is no room below": async ({ page, assert }) => {
    const t0 = await rect(page, "#trigger-side-bottom");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: Math.ceil(t0.bottom + 12), deviceScaleFactor: 1, mobile: false });
    await page.eval(() => document.getElementById("trigger-side-bottom").focus({ preventScroll: true }));
    await page.press("Enter");
    await page.until(() => document.getElementById("menu-side-bottom").matches(":popover-open"));
    await page.settle();
    assert.equal(await attr(page, "#menu-side-bottom", "data-side"), "top");
    const t = await rect(page, "#trigger-side-bottom");
    const m = await rect(page, "#menu-side-bottom");
    assert.near(m.bottom, t.top - 4, 1);
  },

  "Castanet.position clamps into the viewport": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const a = document.createElement("div");
      a.style.cssText = "position:fixed;top:100px;left:" + (innerWidth - 30) + "px;width:20px;height:20px";
      const c = document.createElement("div");
      c.style.cssText = "width:200px;height:50px";
      document.body.append(a, c);
      Castanet.position(c, a, { side: "bottom", align: "start", sideOffset: 4 });
      const b = c.getBoundingClientRect();
      return { right: b.right, vw: document.documentElement.clientWidth, top: b.top };
    });
    assert.near(r.right, r.vw - 8, 1);
    assert.near(r.top, 124, 1);
  },

  "Castanet.init is idempotent": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(); Castanet.init(document.body); });
    await openByClick(page, "#trigger-account", "menu-account");
    assert.equal(await isShown(page, "#menu-account"), true, "one click still opens (no double toggle)");
  },

  "rendered popover=auto (works without JS); the script switches it to manual": async ({ page, assert }) => {
    assert.equal(await attr(page, "#menu-scroll", "popover"), "manual");
    assert.equal(await page.eval(() => document.querySelectorAll('[data-slot$="menu-content"][popover="auto"], [data-slot$="sub-content"][popover="auto"]').length), 0);
  },

  "closes when its trigger is scrolled out of its scroll box": async ({ page, assert }) => {
    await openByClick(page, "#trigger-scroll", "menu-scroll");
    await page.eval(() => { document.getElementById("menu-scrollbox").scrollTop = 20; });
    await page.settle();
    assert.ok(await page.eval(() => document.getElementById("menu-scroll").matches(":popover-open")), "still open while the trigger shows");
    const t = await rect(page, "#trigger-scroll");
    const m = await rect(page, "#menu-scroll");
    assert.near(m.top, t.bottom + 4, 1, "and it follows the trigger");
    await page.eval(() => { document.getElementById("menu-scrollbox").scrollTop = 200; });
    await isClosed(page, "menu-scroll");
    assert.equal(await attr(page, "#trigger-scroll", "aria-expanded"), "false");
  },

  "without JS: popovertarget opens the menu natively and Esc closes it": async ({ page, assert }) => {
    const url = await page.eval(() => location.href);
    await page.send("Emulation.setScriptExecutionDisabled", { value: true });
    await page.goto(url);
    assert.equal(await page.eval(() => typeof window.Castanet), "undefined", "no script ran");
    assert.equal(await attr(page, "#menu-scroll", "popover"), "auto");
    await page.click("#trigger-scroll");
    await page.until(() => document.getElementById("menu-scroll").matches(":popover-open"));
    const t = await rect(page, "#trigger-scroll");
    const m = await rect(page, "#menu-scroll");
    assert.near(m.top, t.bottom + 4, 1, "anchored under its trigger (CSS anchor positioning)");
    assert.near(m.left, t.left, 1);
    await page.press("Escape");
    await page.until(() => !document.getElementById("menu-scroll").matches(":popover-open"), { message: "Esc did not close it" });
    await page.click("#trigger-scroll");
    await page.until(() => document.getElementById("menu-scroll").matches(":popover-open"));
    await page.click({ x: t.right + 40, y: t.top });
    await page.until(() => !document.getElementById("menu-scroll").matches(":popover-open"), { message: "a click outside did not close it" });
    await page.send("Emulation.setScriptExecutionDisabled", { value: false });
  },

  "prefers-reduced-motion: the open and close animations are near-instant": async ({ page, assert }) => {
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    try {
      await page.click("#trigger-account");
      await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
      const d = await page.eval(() => getComputedStyle(document.getElementById("menu-account")).animationDuration);
      assert.ok(parseFloat(d) < 0.001, `animation-duration ${d}`);
      await page.press("Escape");
      await isClosed(page, "menu-account");
    } finally {
      await page.send("Emulation.setEmulatedMedia", { features: [] });
    }
    await page.click("#trigger-account");
    await page.until(() => document.getElementById("menu-account").matches(":popover-open"));
    const normal = await page.eval(() => getComputedStyle(document.getElementById("menu-account")).animationDuration);
    assert.ok(parseFloat(normal) >= 0.1, `without the preference it animates: ${normal}`);
  },
};
