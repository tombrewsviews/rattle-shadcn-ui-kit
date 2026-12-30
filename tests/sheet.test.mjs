// Sheet: a native modal <dialog> pinned to an edge; slide animations, every side, the X button,
// Close, Esc, backdrop, focus trap and return, scrolling.
import { attr, focused, isShown } from "./lib/dom.mjs";

const box = (page, sel) => page.eval((s) => document.querySelector(s).getBoundingClientRect().toJSON(), sel);
const open = async (page, trigger, dialog) => {
  await page.click(trigger);
  await page.until((d) => document.getElementById(d).open && document.getElementById(d).dataset.state === "open", {}, dialog);
  await page.settle();
};
const closed = (page, dialog) =>
  page.until((d) => !document.getElementById(d).open, { message: `${dialog} did not close` }, dialog);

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
  "opens on the right (default): full height, sm:max-w-sm, focus on the first field": async ({ page, assert }) => {
    assert.equal(await isShown(page, "#sheet-demo"), false);
    await page.click("#open-sheet");
    const anim = await page.eval(() => {
      const d = document.getElementById("sheet-demo");
      const a = d.getAnimations()[0];
      return a ? { name: a.animationName, duration: a.effect.getComputedTiming().duration } : null;
    });
    assert.ok(anim, "an enter animation runs");
    assert.equal(anim.duration, 500, "data-[state=open]:duration-500");
    await page.until(() => document.getElementById("sheet-demo").dataset.state === "open");
    await page.settle();
    const r = await box(page, "#sheet-demo");
    const vw = await page.eval(() => document.documentElement.clientWidth);
    const vh = await page.eval(() => innerHeight);
    assert.near(r.right, vw, 1);
    assert.near(r.top, 0, 0.5);
    assert.near(r.height, vh, 1);
    assert.near(r.width, 384, 1);
    assert.equal(await attr(page, "#sheet-demo", "data-side"), "right");
    assert.equal(await focused(page), "#sheet-name");
    assert.equal(await attr(page, "#open-sheet", "aria-expanded"), "true");
    const label = await page.eval(() => document.getElementById(document.getElementById("sheet-demo").getAttribute("aria-labelledby")).textContent);
    assert.equal(label, "Edit profile");
  },

  "the footer sits at the bottom (mt-auto) and the X at top-4 right-4": async ({ page, assert }) => {
    await open(page, "#open-sheet", "sheet-demo");
    const d = await box(page, "#sheet-demo");
    const f = await box(page, "#sheet-demo [data-slot=sheet-footer]");
    const x = await box(page, "#sheet-demo .cn-sheet-content-close");
    assert.near(f.bottom, d.bottom, 1);
    assert.near(x.top, d.top + 16, 1);
    assert.near(x.right, d.right - 16, 1);
    const svg = await box(page, "#sheet-demo .cn-sheet-content-close svg");
    assert.near(svg.width, 16, 0.5, "size-4");
  },

  "every side is attached to its edge": async ({ page, assert }) => {
    const vw = await page.eval(() => document.documentElement.clientWidth);
    const vh = await page.eval(() => innerHeight);
    for (const side of ["top", "right", "bottom", "left"]) {
      await open(page, `#open-${side}`, `sheet-${side}`);
      const r = await box(page, `#sheet-${side}`);
      if (side === "top") assert.ok(Math.abs(r.top) < 1 && Math.abs(r.width - vw) < 1 && r.height < vh / 2, `${side}: ${JSON.stringify(r)}`);
      if (side === "bottom") assert.ok(Math.abs(r.bottom - vh) < 1 && Math.abs(r.width - vw) < 1 && r.height < vh / 2, `${side}: ${JSON.stringify(r)}`);
      if (side === "left") assert.ok(Math.abs(r.left) < 1 && Math.abs(r.height - vh) < 1 && Math.abs(r.width - 384) < 1, `${side}: ${JSON.stringify(r)}`);
      if (side === "right") assert.ok(Math.abs(r.right - vw) < 1 && Math.abs(r.height - vh) < 1, `${side}: ${JSON.stringify(r)}`);
      const border = await page.eval((s) => {
        const cs = getComputedStyle(document.getElementById(`sheet-${s}`));
        return { top: cs.borderTopWidth, right: cs.borderRightWidth, bottom: cs.borderBottomWidth, left: cs.borderLeftWidth };
      }, side);
      const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" }[side];
      assert.equal(border[opposite], "1px", `${side}: border on the inner edge`);
      await page.press("Escape");
      await closed(page, `sheet-${side}`);
      assert.equal(await focused(page), `#open-${side}`);
    }
  },

  "Esc plays the slide-out, then closes and returns focus": async ({ page, assert }) => {
    await open(page, "#open-sheet", "sheet-demo");
    await watchClose(page, "sheet-demo");
    await page.press("Escape");
    const mid = await closing(page);
    assert.equal(mid.state, "closed");
    assert.equal(mid.open, true, "still open while sliding out");
    assert.equal(mid.duration, 300, "data-[state=closed]:duration-300");
    await closed(page, "sheet-demo");
    assert.equal(await focused(page), "#open-sheet");
    assert.equal(await attr(page, "#open-sheet", "aria-expanded"), "false");
  },

  "the X button, Close, submit and the backdrop close it": async ({ page, assert }) => {
    await open(page, "#open-sheet", "sheet-demo");
    await page.click("#sheet-demo .cn-sheet-content-close");
    await closed(page, "sheet-demo");
    await open(page, "#open-sheet", "sheet-demo");
    await page.click("#sheet-close");
    await closed(page, "sheet-demo");
    await open(page, "#open-sheet", "sheet-demo");
    await page.click("#sheet-save");
    await closed(page, "sheet-demo");
    await open(page, "#open-sheet", "sheet-demo");
    await page.click({ x: 100, y: 450 });
    await closed(page, "sheet-demo");
  },

  "no X, no backdrop close, opened by id": async ({ page, assert }) => {
    await open(page, "#open-plain", "sheet-plain");
    assert.equal(await page.eval(() => !!document.querySelector("#sheet-plain .cn-sheet-content-close")), false);
    await page.click({ x: 100, y: 450 });
    await page.settle();
    assert.equal(await isShown(page, "#sheet-plain"), true);
    await page.click("#sheet-plain-close");
    await closed(page, "sheet-plain");
    assert.equal(await focused(page), "#open-plain");
  },

  "Tab stays inside": async ({ page, assert }) => {
    await open(page, "#open-sheet", "sheet-demo");
    for (let i = 0; i < 7; i++) {
      await page.press("Tab");
      assert.ok(await page.eval(() => document.getElementById("sheet-demo").contains(document.activeElement)));
    }
  },

  "long content scrolls inside; the page does not": async ({ page, assert }) => {
    await open(page, "#open-long", "sheet-long");
    const s = await page.eval(() => {
      const d = document.getElementById("sheet-long");
      return { inner: d.scrollHeight > d.clientHeight, root: getComputedStyle(document.documentElement).overflow };
    });
    assert.ok(s.inner);
    assert.equal(s.root, "hidden");
  },

  "the navigation sheet opens from the left with links": async ({ page, assert, theme }) => {
    await open(page, "#open-nav", "sheet-nav");
    const r = await box(page, "#sheet-nav");
    assert.near(r.left, 0, 0.5);
    assert.near(r.width, 288, 1, "the demo's max-width 18rem");
    assert.equal(await attr(page, "#open-nav", "aria-label"), "Open menu");
    const bg = await page.eval(() => getComputedStyle(document.getElementById("sheet-nav")).backgroundColor);
    assert.equal(bg, theme === "dark" ? "oklch(0.145 0 0)" : "oklch(1 0 0)", "bg-background");
  },
};
