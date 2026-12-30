// Drawer: a native modal <dialog> attached to an edge (bottom by default) with vaul's slide
// animation, the handle, every direction, Close, Esc, backdrop, focus trap and return.
import { attr, focused, isShown } from "./lib/dom.mjs";

const box = (page, sel) => page.eval((s) => document.querySelector(s).getBoundingClientRect().toJSON(), sel);
const open = async (page, trigger, dialog) => {
  await page.click(trigger);
  await page.until((d) => document.getElementById(d).open && document.getElementById(d).dataset.state === "open", {}, dialog);
  await page.settle();
};
const closed = (page, dialog) =>
  page.until((d) => !document.getElementById(d).open, { message: `${dialog} did not close` }, dialog);

export default {
  "opens at the bottom with vaul's slide-in, rounded top, the handle and a centred header": async ({ page, assert }) => {
    assert.equal(await isShown(page, "#drawer-demo"), false);
    await page.click("#open-drawer");
    const anim = await page.eval(() => {
      const a = document.getElementById("drawer-demo").getAnimations().find((x) => x.effect.target === document.getElementById("drawer-demo") && !x.effect.pseudoElement);
      return a ? { name: a.animationName, duration: a.effect.getComputedTiming().duration } : null;
    });
    assert.deepEqual(anim, { name: "cn-drawer-from-bottom", duration: 500 });
    await page.until(() => document.getElementById("drawer-demo").dataset.state === "open");
    await page.settle();
    const r = await box(page, "#drawer-demo");
    const vw = await page.eval(() => document.documentElement.clientWidth);
    const vh = await page.eval(() => innerHeight);
    assert.near(r.bottom, vh, 1);
    assert.near(r.left, 0, 0.5);
    assert.near(r.width, vw, 1);
    assert.ok(r.height <= vh * 0.8 + 1, "max-h-[80vh]");
    const s = await page.eval(() => {
      const d = document.getElementById("drawer-demo");
      const cs = getComputedStyle(d);
      const h = d.querySelector(".cn-drawer-handle");
      const hb = h.getBoundingClientRect();
      return { tl: cs.borderTopLeftRadius, bl: cs.borderBottomLeftRadius, bt: cs.borderTopWidth, handle: { w: hb.width, h: hb.height, display: getComputedStyle(h).display }, align: getComputedStyle(d.querySelector("[data-slot=drawer-header]")).textAlign };
    });
    assert.equal(s.tl, "10px", "rounded-t-lg");
    assert.equal(s.bl, "0px");
    assert.equal(s.bt, "1px", "border-t");
    assert.deepEqual(s.handle, { w: 100, h: 8, display: "block" });
    assert.equal(s.align, "center");
    assert.equal(await page.eval(() => document.activeElement.getAttribute("aria-label")), "Decrease", "first focusable");
    assert.equal(await attr(page, "#open-drawer", "aria-expanded"), "true");
  },

  "every direction is attached to its edge; the handle shows only at the bottom": async ({ page, assert }) => {
    const vw = await page.eval(() => document.documentElement.clientWidth);
    const vh = await page.eval(() => innerHeight);
    for (const dir of ["top", "bottom", "left", "right"]) {
      await open(page, `#open-${dir}`, `drawer-${dir}`);
      const r = await box(page, `#drawer-${dir}`);
      if (dir === "top") assert.ok(Math.abs(r.top) < 1 && Math.abs(r.width - vw) < 1 && r.height < vh * 0.8, `${dir} ${JSON.stringify(r)}`);
      if (dir === "bottom") assert.ok(Math.abs(r.bottom - vh) < 1 && Math.abs(r.width - vw) < 1, `${dir} ${JSON.stringify(r)}`);
      if (dir === "left") assert.ok(Math.abs(r.left) < 1 && Math.abs(r.height - vh) < 1 && Math.abs(r.width - 384) < 1, `${dir} ${JSON.stringify(r)}`);
      if (dir === "right") assert.ok(Math.abs(r.right - vw) < 1 && Math.abs(r.height - vh) < 1 && Math.abs(r.width - 384) < 1, `${dir} ${JSON.stringify(r)}`);
      const handle = await page.eval((d) => getComputedStyle(document.querySelector(`#drawer-${d} .cn-drawer-handle`)).display, dir);
      assert.equal(handle, dir === "bottom" ? "block" : "none", `${dir} handle`);
      await page.press("Escape");
      const anim = await page.eval((d) => document.getElementById(`drawer-${d}`).getAnimations().map((a) => a.animationName).filter((n) => n.startsWith("cn-drawer-to")), dir);
      assert.deepEqual(anim, [`cn-drawer-to-${dir}`], `${dir} slides out`);
      await closed(page, `drawer-${dir}`);
      assert.equal(await focused(page), `#open-${dir}`);
    }
  },

  "Close, the backdrop and Esc close it; the overlay fades": async ({ page, assert }) => {
    await open(page, "#open-drawer", "drawer-demo");
    await page.click("#drawer-cancel");
    await closed(page, "drawer-demo");
    assert.equal(await focused(page), "#open-drawer");
    await open(page, "#open-drawer", "drawer-demo");
    await page.click({ x: 640, y: 40 });
    await closed(page, "drawer-demo");
    await open(page, "#open-drawer", "drawer-demo");
    const backdrop = await page.eval(() => getComputedStyle(document.getElementById("drawer-demo"), "::backdrop").backgroundColor);
    assert.equal(backdrop, "oklab(0 0 0 / 0.5)", "bg-black/50");
    await page.press("Escape");
    await closed(page, "drawer-demo");
  },

  "close_on_outside_click(false) keeps it open on a backdrop click": async ({ page, assert }) => {
    await open(page, "#open-sticky", "drawer-sticky");
    await page.click({ x: 640, y: 40 });
    await page.settle();
    assert.equal(await isShown(page, "#drawer-sticky"), true);
    await page.click("#drawer-sticky-close");
    await closed(page, "drawer-sticky");
    assert.equal(await focused(page), "#open-sticky");
  },

  "Tab stays inside": async ({ page, assert }) => {
    await open(page, "#open-drawer", "drawer-demo");
    for (let i = 0; i < 6; i++) {
      await page.press("Tab");
      assert.ok(await page.eval(() => document.getElementById("drawer-demo").contains(document.activeElement)));
    }
  },

  "long content scrolls inside the 80vh drawer": async ({ page, assert }) => {
    await open(page, "#open-long", "drawer-long");
    const s = await page.eval(() => {
      const d = document.getElementById("drawer-long");
      const r = d.getBoundingClientRect();
      return { h: r.height, vh: innerHeight, scrolls: d.scrollHeight > d.clientHeight || [...d.querySelectorAll("div")].some((x) => x.scrollHeight > x.clientHeight + 1) };
    });
    assert.near(s.h, s.vh * 0.8, 1);
    assert.ok(s.scrolls);
  },

  "the demo's goal buttons step by 10 between 200 and 400 (demo.js, no inline script)": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("goal-increase").click());
    assert.equal(await page.eval(() => document.getElementById("goal-value").textContent), "360");
    for (let i = 0; i < 6; i++) await page.eval(() => document.getElementById("goal-increase").click());
    assert.equal(await page.eval(() => document.getElementById("goal-value").textContent), "400");
    assert.equal(await page.eval(() => document.getElementById("goal-increase").disabled), true);
    await page.eval(() => document.getElementById("goal-decrease").click());
    assert.equal(await page.eval(() => document.getElementById("goal-increase").disabled), false);
  },
};
