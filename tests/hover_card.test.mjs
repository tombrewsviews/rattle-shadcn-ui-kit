// Hover Card: open/close delays on hover and focus, staying open over the card, Esc and outside
// press, placement, and triggers that target a shared card by id.
import { attr, isShown } from "./lib/dom.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const box = (page, sel) => page.eval((s) => document.querySelector(s).getBoundingClientRect().toJSON(), sel);
const state = (page, sel) => attr(page, sel, "data-state");
const away = (page) => page.mouse("mouseMoved", 1200, 880);

// A touch tap (touchstart/touchend through CDP touch emulation) at an element's centre.
const tap = async (page, sel) => {
  const { x, y } = await page.center(sel);
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await page.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await page.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

export default {
  "hover opens after the open delay, below the trigger, centred, 4px away": async ({ page, assert }) => {
    await page.hover("#trigger-nextjs");
    await sleep(350);
    assert.equal(await isShown(page, "#card-nextjs"), false, "not before 700ms");
    await page.until(() => document.getElementById("card-nextjs").dataset.state === "open", { timeout: 2000 });
    await page.settle();
    assert.equal(await state(page, "#trigger-nextjs"), "open");
    const t = await box(page, "#trigger-nextjs");
    const c = await box(page, "#card-nextjs");
    assert.equal(await attr(page, "#card-nextjs", "data-side"), "bottom");
    assert.near(c.top, t.bottom + 4, 1);
    assert.near(c.left + c.width / 2, t.left + t.width / 2, 1);
    assert.near(c.width, 320, 1, "the demo's w-80");
  },

  "leaving closes after the close delay; moving onto the card keeps it open": async ({ page, assert }) => {
    await page.hover("#trigger-nextjs");
    await page.until(() => document.getElementById("card-nextjs").dataset.state === "open", { timeout: 2000 });
    await page.settle();
    // Into the card: stays open past the close delay.
    const c = await box(page, "#card-nextjs");
    await page.mouse("mouseMoved", c.left + c.width / 2, c.top + 2);
    await page.mouse("mouseMoved", c.left + c.width / 2, c.top + c.height / 2);
    await sleep(500);
    assert.equal(await state(page, "#card-nextjs"), "open");
    // Away: still open just after leaving, closed after 300ms + the exit animation.
    await away(page);
    await sleep(100);
    assert.equal(await state(page, "#card-nextjs"), "open", "close delay");
    await page.until(() => !document.getElementById("card-nextjs").matches(":popover-open"), { timeout: 2000 });
    assert.equal(await state(page, "#trigger-nextjs"), "closed");
  },

  "keyboard focus opens it, blur closes it": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("trigger-top").focus());
    await page.until(() => document.getElementById("card-top").dataset.state === "open");
    await page.press("Tab");
    await page.until(() => document.getElementById("card-top").dataset.state === "closed");
  },

  "Esc and a press outside close it at once": async ({ page, assert }) => {
    await page.hover("#trigger-right");
    await page.until(() => document.getElementById("card-right").dataset.state === "open");
    await page.press("Escape");
    assert.equal(await state(page, "#card-right"), "closed");
    await page.until(() => !document.getElementById("card-right").matches(":popover-open"));
    await page.hover("#trigger-left");
    await page.until(() => document.getElementById("card-left").dataset.state === "open");
    await page.click({ x: 1200, y: 880 });
    assert.equal(await state(page, "#card-left"), "closed");
  },

  "each side places the card on that side with shadcn's slide-in": async ({ page, assert }) => {
    for (const side of ["top", "right", "bottom", "left"]) {
      await page.hover(`#trigger-${side}`);
      await page.until((s) => document.getElementById(`card-${s}`).dataset.state === "open", {}, side);
      await page.settle();
      const t = await box(page, `#trigger-${side}`);
      const c = await box(page, `#card-${side}`);
      assert.equal(await attr(page, `#card-${side}`, "data-side"), side);
      if (side === "top") assert.near(c.bottom, t.top - 4, 1);
      if (side === "bottom") assert.near(c.top, t.bottom + 4, 1);
      if (side === "right") assert.near(c.left, t.right + 4, 1);
      if (side === "left") assert.near(c.right, t.left - 4, 1);
      await page.press("Escape");
      await page.until((s) => !document.getElementById(`card-${s}`).matches(":popover-open"), {}, side);
    }
  },

  "the content is themed like a popover": async ({ page, assert, theme }) => {
    await page.hover("#trigger-bottom");
    await page.until(() => document.getElementById("card-bottom").dataset.state === "open");
    await page.settle();
    const s = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("card-bottom"));
      return { bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, pad: cs.paddingTop, shadow: cs.boxShadow !== "none", border: cs.borderTopWidth, z: cs.zIndex };
    });
    assert.equal(s.radius, "8px", "rounded-md");
    assert.equal(s.pad, "16px", "p-4");
    assert.equal(s.border, "1px");
    assert.ok(s.shadow, "shadow-md");
    assert.equal(s.bg, theme === "dark" ? "oklch(0.205 0 0)" : "oklch(1 0 0)");
  },

  "mentions in text target a shared card by id and it follows the hovered link": async ({ page, assert }) => {
    await page.hover("#mention-olivia-1");
    await page.until(() => document.getElementById("card-olivia").dataset.state === "open", { timeout: 2000 });
    await page.settle();
    const first = await box(page, "#card-olivia");
    const t1 = await box(page, "#mention-olivia-1");
    assert.near(first.left + first.width / 2, t1.left + t1.width / 2, 1);
    await page.hover("#mention-olivia-2");
    await page.until(() => document.getElementById("mention-olivia-2").dataset.state === "open", { timeout: 2000 });
    await page.settle();
    const second = await box(page, "#card-olivia");
    const t2 = await box(page, "#mention-olivia-2");
    assert.near(second.left + second.width / 2, Math.max(t2.left + t2.width / 2, second.width / 2 + 8), 1, "follows the second link");
    assert.equal(await state(page, "#mention-olivia-1"), "closed");
    // The paragraph stayed one <p> (the cards are outside it).
    assert.equal(await page.eval(() => document.getElementById("mention-olivia-2").closest("p") === document.getElementById("mention-olivia-1").closest("p")), true);
  },

  "re-init does not bind twice": async ({ page, assert }) => {
    await page.eval(() => {
      window.Castanet.init(document);
      window.Castanet.init(document);
      window.__opens = 0;
      document.getElementById("card-top").addEventListener("castanet:open", () => window.__opens++);
    });
    await page.hover("#trigger-top");
    await page.until(() => document.getElementById("card-top").dataset.state === "open");
    await sleep(100);
    assert.equal(await page.eval(() => window.__opens), 1);
  },

  "a touch tap neither opens it nor opens it through the focus it gives": async ({ page, assert }) => {
    await tap(page, "#trigger-top");
    await sleep(300); // the card-top root has no delays
    assert.equal(await page.eval(() => document.activeElement.id), "trigger-top", "the tap focused the trigger");
    assert.equal(await state(page, "#card-top"), "closed");
    assert.equal(await isShown(page, "#card-top"), false);
  },
};
