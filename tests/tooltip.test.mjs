// Tooltip: role/aria-describedby, hover (delayed-open) and keyboard focus (instant-open), the
// grace area onto the content, close on leave / blur / press / Esc / scroll, provider delay and
// skip delay, one open at a time, placement with the arrow, hidden content, span triggers.
import { attr, isShown } from "./lib/dom.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const box = (page, sel) => page.eval((s) => document.querySelector(s).getBoundingClientRect().toJSON(), sel);
const state = (page, sel) => attr(page, sel, "data-state");
const isOpenState = (s) => s === "delayed-open" || s === "instant-open";
const opened = (page, id) =>
  page.until((i) => ["delayed-open", "instant-open"].includes(document.getElementById(i).dataset.state), { message: `${id} did not open` }, id);
const gone = (page, id) => page.until((i) => !document.getElementById(i).matches(":popover-open"), { message: `${id} did not hide` }, id);

// Snapshot of the element at the moment its data-state turns "closed" (still open/shown, its exit
// animations), so the check doesn't race the 200-300ms animation.
const watchClose = (page, id) =>
  page.eval((i) => {
    const el = document.getElementById(i);
    window.__closing = new Promise((resolve) => {
      const mo = new MutationObserver(() => {
        if (el.dataset.state !== "closed") return;
        mo.disconnect();
        const anims = el.getAnimations();
        resolve({
          open: el.tagName === "DIALOG" ? el.open : el.matches(":popover-open"),
          state: el.dataset.state,
          anims: anims.length,
          duration: anims.length ? anims[0].effect.getComputedTiming().duration : 0,
        });
      });
      mo.observe(el, { attributes: true, attributeFilter: ["data-state"] });
    });
    return true;
  }, id);
const closing = (page) => page.eval(() => window.__closing);

// A touch tap (touchstart/touchend through CDP touch emulation) at an element's centre.
const tap = async (page, sel) => {
  const { x, y } = await page.center(sel);
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

export default {
  "the trigger is described by the tooltip": async ({ page, assert }) => {
    assert.equal(await attr(page, "#tip-demo", "role"), "tooltip");
    assert.equal(await attr(page, "#trigger-demo", "aria-describedby"), "tip-demo");
    assert.equal(await isShown(page, "#tip-demo"), false);
  },

  "hover opens (delayed-open, shadcn's 0ms delay) above the trigger with the arrow": async ({ page, assert, theme }) => {
    await page.hover("#trigger-demo");
    await opened(page, "tip-demo");
    await page.settle();
    assert.equal(await state(page, "#tip-demo"), "delayed-open");
    assert.equal(await state(page, "#trigger-demo"), "delayed-open");
    const t = await box(page, "#trigger-demo");
    const c = await box(page, "#tip-demo");
    const a = await box(page, "#tip-demo .cn-tooltip-arrow");
    assert.equal(await attr(page, "#tip-demo", "data-side"), "top");
    assert.near(c.bottom, t.top - 10, 1, "sideOffset 0 + the arrow's 10px, as Radix");
    assert.near(c.left + c.width / 2, t.left + t.width / 2, 1, "centred");
    assert.near(a.left + a.width / 2, t.left + t.width / 2, 1, "arrow points at the trigger");
    assert.ok(a.bottom > c.bottom + 2 && a.bottom < t.top, "arrow tip between tooltip and trigger");
    const s = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("tip-demo"));
      return { bg: cs.backgroundColor, fg: cs.color, fs: cs.fontSize, radius: cs.borderTopLeftRadius, arrow: getComputedStyle(document.querySelector("#tip-demo .cn-tooltip-arrow")).backgroundColor };
    });
    assert.equal(s.fs, "12px", "text-xs");
    assert.equal(s.radius, "8px", "rounded-md");
    assert.equal(s.bg, s.arrow, "arrow matches the tooltip");
    assert.equal(s.bg, theme === "dark" ? "oklch(0.985 0 0)" : "oklch(0.145 0 0)", "bg-foreground");
  },

  "leaving closes it with the exit animation": async ({ page, assert }) => {
    await page.hover("#trigger-demo");
    await opened(page, "tip-demo");
    await page.settle();
    await watchClose(page, "tip-demo");
    await page.mouse("mouseMoved", 1200, 880);
    const mid = await closing(page);
    assert.equal(mid.state, "closed");
    assert.equal(mid.open, true, "still shown while animating out");
    assert.ok(mid.anims > 0, "an exit animation runs");
    await gone(page, "tip-demo");
    assert.equal(await state(page, "#trigger-demo"), "closed");
  },

  "the pointer can travel onto the tooltip (grace area); sideways it closes": async ({ page, assert }) => {
    await page.hover("#trigger-demo");
    await opened(page, "tip-demo");
    await page.settle();
    const t = await box(page, "#trigger-demo");
    const c = await box(page, "#tip-demo");
    const x = t.left + t.width / 2;
    for (let y = t.top + 2; y > c.top + 4; y -= 3) await page.mouse("mouseMoved", x, y);
    await sleep(150);
    assert.ok(isOpenState(await state(page, "#tip-demo")), "open over the content");
    // Back onto the trigger, then out sideways: closes at once.
    await page.mouse("mouseMoved", x, t.top + t.height / 2);
    await page.mouse("mouseMoved", t.right + 2, t.top + t.height / 2);
    await page.mouse("mouseMoved", t.right + 40, t.top + t.height / 2);
    assert.equal(await state(page, "#tip-demo"), "closed");
  },

  "disable_hoverable_content: leaving towards the tooltip closes it": async ({ page, assert }) => {
    await page.hover("#trigger-nohover");
    await opened(page, "tip-nohover");
    const t = await box(page, "#trigger-nohover");
    await page.mouse("mouseMoved", t.left + t.width / 2, t.top - 3);
    assert.equal(await state(page, "#tip-nohover"), "closed");
  },

  "keyboard focus opens at once; blur and Esc close": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("trigger-top").focus());
    await page.press("Tab");
    assert.equal(await state(page, "#tip-right"), "instant-open", "Tab onto the next trigger");
    assert.equal(await state(page, "#tip-top"), "closed");
    await page.press("Escape");
    assert.equal(await state(page, "#tip-right"), "closed");
    assert.equal(await page.eval(() => document.activeElement.id), "trigger-right", "focus stays");
    await page.press("Tab");
    assert.equal(await state(page, "#tip-bottom"), "instant-open");
    await page.press("Shift+Tab");
    assert.equal(await state(page, "#tip-bottom"), "closed");
  },

  "a press on the trigger closes it and its focus does not reopen it": async ({ page, assert }) => {
    await page.hover("#trigger-demo");
    await opened(page, "tip-demo");
    await page.click("#trigger-demo");
    assert.equal(await state(page, "#tip-demo"), "closed");
    await sleep(100);
    assert.equal(await state(page, "#tip-demo"), "closed");
    assert.equal(await page.eval(() => document.activeElement.id), "trigger-demo");
  },

  "provider delay 500ms, then neighbours open instantly within the skip delay": async ({ page, assert }) => {
    await page.hover("#format-bold");
    await sleep(250);
    assert.equal(await state(page, "#tip-format-bold"), "closed", "waits for the delay");
    await page.until(() => document.getElementById("tip-format-bold").dataset.state === "delayed-open", { timeout: 2000 });
    await page.hover("#format-italic");
    await opened(page, "tip-format-italic");
    assert.equal(await state(page, "#tip-format-italic"), "instant-open");
    assert.equal(await state(page, "#tip-format-bold"), "closed", "one at a time");
    // After the skip delay (300ms) without a tooltip, the delay applies again.
    await page.mouse("mouseMoved", 1200, 880);
    await sleep(450);
    await page.hover("#format-underline");
    await sleep(200);
    assert.equal(await state(page, "#tip-format-underline"), "closed");
    await page.until(() => document.getElementById("tip-format-underline").dataset.state === "delayed-open", { timeout: 2000 });
  },

  "each side places the tooltip and its arrow on that side": async ({ page, assert }) => {
    for (const side of ["top", "right", "bottom", "left"]) {
      await page.hover(`#trigger-${side}`);
      await opened(page, `tip-${side}`);
      await page.settle();
      const t = await box(page, `#trigger-${side}`);
      const c = await box(page, `#tip-${side}`);
      const a = await box(page, `#tip-${side} .cn-tooltip-arrow`);
      assert.equal(await attr(page, `#tip-${side}`, "data-side"), side);
      if (side === "top") assert.ok(c.bottom <= t.top - 9 && a.bottom > c.bottom + 3, side);
      if (side === "bottom") assert.ok(c.top >= t.bottom + 9 && a.top < c.top - 3, side);
      if (side === "right") assert.ok(c.left >= t.right + 9 && a.left < c.left - 3, side);
      if (side === "left") assert.ok(c.right <= t.left - 9 && a.right > c.right + 3, side);
      if (side === "top" || side === "bottom") assert.near(a.left + a.width / 2, t.left + t.width / 2, 1.5, `${side} arrow centred`);
      else assert.near(a.top + a.height / 2, t.top + t.height / 2, 1.5, `${side} arrow centred`);
      await page.mouse("mouseMoved", 1200, 880);
      await gone(page, `tip-${side}`);
    }
  },

  "align start / end": async ({ page, assert }) => {
    await page.hover("#trigger-align-start");
    await opened(page, "tip-align-start");
    await page.settle();
    let t = await box(page, "#trigger-align-start");
    let c = await box(page, "#tip-align-start");
    assert.near(c.left, t.left, 1);
    await page.hover("#trigger-align-end");
    await opened(page, "tip-align-end");
    await page.settle();
    t = await box(page, "#trigger-align-end");
    c = await box(page, "#tip-align-end");
    assert.near(c.right, t.right, 1);
  },

  "hidden content never opens": async ({ page, assert }) => {
    await page.hover("#trigger-hidden");
    await sleep(200);
    assert.equal(await state(page, "#tip-hidden"), "closed");
    await page.eval(() => document.getElementById("trigger-hidden").focus());
    await sleep(50);
    assert.equal(await isShown(page, "#tip-hidden"), false);
  },

  "a span trigger around a disabled button opens on hover and focus": async ({ page, assert }) => {
    await page.hover("#trigger-disabled");
    await opened(page, "tip-disabled");
    await page.mouse("mouseMoved", 1200, 880);
    await gone(page, "tip-disabled");
    await page.eval(() => document.getElementById("trigger-disabled").focus());
    assert.equal(await state(page, "#tip-disabled"), "instant-open");
  },

  "scrolling the page closes it": async ({ page, assert }) => {
    await page.hover("#row-2-more");
    await opened(page, "tip-row-2-more");
    assert.equal(await attr(page, "#tip-row-2-more", "data-side"), "left");
    await page.eval(() => window.scrollBy(0, -40));
    await page.until(() => document.getElementById("tip-row-2-more").dataset.state === "closed");
  },

  "a touch tap does not open it": async ({ page, assert }) => {
    await tap(page, "#trigger-demo");
    await sleep(200);
    assert.equal(await page.eval(() => document.activeElement.id), "trigger-demo", "the tap focused the trigger");
    assert.equal(await state(page, "#tip-demo"), "closed");
    assert.equal(await isShown(page, "#tip-demo"), false);
  },

  "a checkbox trigger keeps its own data-state while the tooltip opens and closes": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("trigger-check").dataset.state), "checked");
    await page.eval(() => document.getElementById("trigger-check").focus());
    await page.until(() => document.getElementById("tip-check").matches(":popover-open"));
    assert.equal(await page.eval(() => document.getElementById("trigger-check").dataset.state), "checked", "not overwritten by the tooltip");
    assert.equal(await page.eval(() => document.getElementById("trigger-check").getAttribute("aria-describedby")), "tip-check");
    await page.press(" ");
    await page.until(() => document.getElementById("trigger-check").dataset.state === "unchecked");
    await page.eval(() => document.getElementById("trigger-check").blur());
    await page.until(() => !document.getElementById("tip-check").matches(":popover-open"));
    assert.equal(await page.eval(() => document.getElementById("trigger-check").dataset.state), "unchecked");
  },
};
