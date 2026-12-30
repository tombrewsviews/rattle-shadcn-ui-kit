// Popover: click toggling, focus into the content, Esc / outside press / focus leaving close it,
// placement (side, align, offsets, flip, anchor), ARIA wiring and the exit animation.
import { attr, focused, isShown } from "./lib/dom.mjs";

const box = (page, sel) => page.eval((s) => document.querySelector(s).getBoundingClientRect().toJSON(), sel);
const state = (page, sel) => attr(page, sel, "data-state");
const open = async (page, trigger, content) => {
  await page.click(trigger);
  await page.until((c) => document.getElementById(c).dataset.state === "open", { message: `${content} did not open` }, content);
  await page.settle();
};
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

export default {
  "click opens below the trigger, centred, 4px away; focus moves in": async ({ page, assert }) => {
    assert.equal(await isShown(page, "#popover-demo"), false);
    await open(page, "#open-popover", "popover-demo");
    assert.equal(await attr(page, "#open-popover", "aria-expanded"), "true");
    assert.equal(await state(page, "#open-popover"), "open");
    assert.equal(await focused(page), "#width", "first tabbable element");
    const t = await box(page, "#open-popover");
    const c = await box(page, "#popover-demo");
    assert.equal(await attr(page, "#popover-demo", "data-side"), "bottom");
    assert.near(c.top, t.bottom + 4, 1);
    assert.near(c.left + c.width / 2, t.left + t.width / 2, 1);
  },

  "ARIA: dialog role, aria-controls, labelled by the title, described by the description": async ({ page, assert }) => {
    const a = await page.eval(() => {
      const c = document.getElementById("popover-demo");
      const t = document.getElementById("open-popover");
      return {
        role: c.getAttribute("role"),
        controls: t.getAttribute("aria-controls"),
        haspopup: t.getAttribute("aria-haspopup"),
        label: document.getElementById(c.getAttribute("aria-labelledby")).textContent,
        desc: document.getElementById(c.getAttribute("aria-describedby")).textContent,
      };
    });
    assert.deepEqual(a, { role: "dialog", controls: "popover-demo", haspopup: "dialog", label: "Dimensions", desc: "Set the dimensions for the layer." });
  },

  "Esc closes with the exit animation and refocuses the trigger": async ({ page, assert }) => {
    await open(page, "#open-popover", "popover-demo");
    await watchClose(page, "popover-demo");
    await page.press("Escape");
    const mid = await closing(page);
    assert.equal(mid.state, "closed");
    assert.equal(mid.open, true, "still shown while animating out");
    assert.ok(mid.anims > 0, "an exit animation runs");
    await gone(page, "popover-demo");
    assert.equal(await focused(page), "#open-popover");
    assert.equal(await attr(page, "#open-popover", "aria-expanded"), "false");
  },

  "clicking the trigger again closes it; a press outside closes it": async ({ page, assert }) => {
    await open(page, "#open-popover", "popover-demo");
    await page.click("#open-popover");
    assert.equal(await state(page, "#popover-demo"), "closed");
    await gone(page, "popover-demo");
    await open(page, "#open-popover", "popover-demo");
    await page.click("#maxHeight");
    assert.equal(await state(page, "#popover-demo"), "open", "a click inside keeps it open");
    await page.click({ x: 1200, y: 880 });
    assert.equal(await state(page, "#popover-demo"), "closed");
    await gone(page, "popover-demo");
    assert.notEqual(await focused(page), "#open-popover", "no focus return after an outside press");
  },

  "Tab past the last field moves focus out and closes it": async ({ page, assert }) => {
    await open(page, "#open-popover", "popover-demo");
    await page.eval(() => document.getElementById("maxHeight").focus());
    await page.press("Tab");
    assert.equal(await state(page, "#popover-demo"), "closed");
    await page.press("Escape");
    await open(page, "#open-popover", "popover-demo");
    await page.press("Shift+Tab");
    assert.equal(await focused(page), "#open-popover", "Shift+Tab from the first field reaches the trigger");
    assert.equal(await state(page, "#popover-demo"), "open", "focus on the trigger keeps it open");
  },

  "each side and alignment": async ({ page, assert }) => {
    for (const side of ["top", "right", "bottom", "left"]) {
      await open(page, `#open-side-${side}`, `popover-side-${side}`);
      const t = await box(page, `#open-side-${side}`);
      const c = await box(page, `#popover-side-${side}`);
      assert.equal(await attr(page, `#popover-side-${side}`, "data-side"), side);
      if (side === "top") assert.near(c.bottom, t.top - 4, 1);
      if (side === "bottom") assert.near(c.top, t.bottom + 4, 1);
      if (side === "right") assert.near(c.left, t.right + 4, 1);
      if (side === "left") assert.near(c.right, t.left - 4, 1);
      await page.press("Escape");
      await gone(page, `popover-side-${side}`);
    }
    for (const align of ["start", "center", "end"]) {
      await open(page, `#open-align-${align}`, `popover-align-${align}`);
      const t = await box(page, `#open-align-${align}`);
      const c = await box(page, `#popover-align-${align}`);
      if (align === "start") assert.near(c.left, t.left, 1);
      if (align === "center") assert.near(c.left + c.width / 2, t.left + t.width / 2, 1);
      if (align === "end") assert.near(c.right, t.right, 1);
      await page.press("Escape");
      await gone(page, `popover-align-${align}`);
    }
    await open(page, "#open-offset", "popover-offset");
    const t = await box(page, "#open-offset");
    const c = await box(page, "#popover-offset");
    assert.near(c.top, t.bottom + 16, 1, "side_offset");
    assert.near(c.left, t.left + 8, 1, "align_offset");
  },

  "flips to the top when there is no room below and follows on scroll": async ({ page, assert }) => {
    await page.eval(() => {
      const t = document.getElementById("open-filter");
      window.scrollBy(0, t.getBoundingClientRect().bottom - innerHeight + 40);
      t.focus();
    });
    await page.press("Enter");
    await page.until(() => document.getElementById("popover-filter").dataset.state === "open");
    await page.settle();
    assert.equal(await attr(page, "#popover-filter", "data-side"), "top");
    let t = await box(page, "#open-filter");
    let c = await box(page, "#popover-filter");
    assert.near(c.bottom, t.top - 4, 1);
    await page.eval(() => window.scrollBy(0, -15));
    await page.until((y) => Math.abs(document.getElementById("open-filter").getBoundingClientRect().top - 4 - document.getElementById("popover-filter").getBoundingClientRect().bottom) < 1, {}, 0);
    t = await box(page, "#open-filter");
    c = await box(page, "#popover-filter");
    assert.near(c.bottom, t.top - 4, 1, "repositioned after scrolling");
  },

  "an Anchor positions the content instead of the trigger": async ({ page, assert }) => {
    await open(page, "#open-anchor", "popover-anchor");
    const a = await box(page, "#anchor-box");
    const c = await box(page, "#popover-anchor");
    assert.near(c.left, a.left, 1, "align start on the anchor");
    assert.near(c.top, a.bottom + 4, 1);
    assert.equal(await focused(page), "#popover-anchor", "no tabbable content: the content itself");
  },

  "controls inside work without closing it": async ({ page, assert }) => {
    await open(page, "#open-filter", "popover-filter");
    assert.equal(await focused(page), "#filter-1");
    await page.click("label[for=filter-1]");
    assert.equal(await page.eval(() => document.getElementById("filter-1").checked), true);
    await page.press(" ");
    assert.equal(await page.eval(() => document.getElementById("filter-1").checked), false);
    assert.equal(await state(page, "#popover-filter"), "open");
  },

  "styles: w-72 by default, popover colours, origin variable": async ({ page, assert, theme }) => {
    await open(page, "#open-side-bottom", "popover-side-bottom");
    const s = await page.eval(() => {
      const c = document.getElementById("popover-side-bottom");
      const cs = getComputedStyle(c);
      return { w: c.getBoundingClientRect().width, bg: cs.backgroundColor, pad: cs.paddingTop, origin: c.style.getPropertyValue("--radix-popover-content-transform-origin") };
    });
    assert.near(s.w, 288, 1, "w-72");
    assert.equal(s.pad, "16px");
    assert.equal(s.origin, "50% 0%");
    assert.equal(s.bg, theme === "dark" ? "oklch(0.205 0 0)" : "oklch(1 0 0)");
  },

  "re-init does not bind twice": async ({ page, assert }) => {
    await page.eval(() => {
      window.Castanet.init(document);
      window.Castanet.init(document);
    });
    await open(page, "#open-popover", "popover-demo");
    assert.equal(await state(page, "#popover-demo"), "open", "one toggle per click");
  },

  "JS API: Castanet.popover.open / close / isOpen, from the content or an element inside it": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const inner = document.querySelector("#popover-demo input, #popover-demo *");
      return {
        opened: Castanet.popover.open(inner),
        isOpen: Castanet.popover.isOpen(document.getElementById("popover-demo")),
        foreign: Castanet.popover.close(document.body),
      };
    });
    assert.deepEqual(r, { opened: true, isOpen: true, foreign: false });
    assert.equal(await attr(page, "#open-popover", "aria-expanded"), "true");
    await page.eval(() => Castanet.popover.close(document.getElementById("popover-demo"), true));
    await gone(page, "popover-demo");
    assert.equal(await focused(page), "#open-popover");
    assert.equal(await attr(page, "#open-popover", "aria-expanded"), "false");
  },
};
