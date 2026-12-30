// Carousel: ARIA, buttons (position, disabled at the ends), next/prev scrolling, keyboard,
// sizes (snap list), vertical, loop, mouse drag, API and events.
import { attr, rect, style } from "./lib/dom.mjs";

const selected = (page, id) => page.eval((i) => Castanet.carousel(document.getElementById(i)).selectedScrollSnap(), id);
const settled = (page, id, index) =>
  page.until(
    (i, n) => {
      const v = document.querySelector(`#${i} [data-slot=carousel-content]`);
      const api = Castanet.carousel(document.getElementById(i));
      const snaps = api.scrollSnapList();
      const pos = document.getElementById(i).dataset.orientation === "vertical" ? v.scrollTop : v.scrollLeft;
      return api.selectedScrollSnap() === n && Math.abs(pos - snaps[n]) < 2;
    },
    { message: `${id} did not settle on ${index}` },
    id,
    index
  );
const prev = (id) => `#${id} [data-slot=carousel-previous]`;
const next = (id) => `#${id} [data-slot=carousel-next]`;

export default {
  "item basis survives a CSP that strips inline styles (re-applied from data-basis)": async ({ page, assert }) => {
    const w = await page.eval(() => {
      const src = document.querySelector("[data-slot=carousel-item][data-basis]");
      const it = src.cloneNode(true);
      it.removeAttribute("style");
      it.removeAttribute("id");
      const box = document.createElement("div");
      box.style.display = "flex";
      box.style.width = "300px";
      box.append(it);
      document.body.append(box);
      Castanet.init(box);
      return [it.getAttribute("data-basis"), it.style.flexBasis, it.getBoundingClientRect().width];
    });
    assert.equal(w[0], "33.3333%");
    assert.equal(w[1], "33.3333%");
    assert.near(w[2], 100, 0.5);
  },

  "markup: region + roledescription, slides are groups, buttons labelled": async ({ page, assert }) => {
    assert.equal(await attr(page, "#ca-demo", "role"), "region");
    assert.equal(await attr(page, "#ca-demo", "aria-roledescription"), "carousel");
    assert.equal(await attr(page, "#ca-demo [data-slot=carousel-item]", "role"), "group");
    assert.equal(await attr(page, "#ca-demo [data-slot=carousel-item]", "aria-roledescription"), "slide");
    assert.equal(await page.eval(() => document.querySelector("#ca-demo [data-slot=carousel-next] .sr-only").textContent), "Next slide");
  },

  "buttons: round 32px outline buttons 3rem outside, vertically centred; prev disabled at start": async ({ page, assert }) => {
    const c = await rect(page, "#ca-demo");
    const p = await rect(page, prev("ca-demo"));
    const n = await rect(page, next("ca-demo"));
    assert.near(p.width, 32, 0.5);
    assert.near(p.height, 32, 0.5);
    assert.near(p.left, c.left - 48, 0.5);
    assert.near(n.right, c.right + 48, 0.5);
    assert.near(p.top + p.height / 2, c.top + c.height / 2, 0.5);
    assert.equal(await style(page, prev("ca-demo"), "border-top-left-radius"), await style(page, prev("ca-demo"), "border-top-right-radius"));
    assert.equal(await page.eval((s) => document.querySelector(s).disabled, prev("ca-demo")), true);
    assert.equal(await page.eval((s) => document.querySelector(s).disabled, next("ca-demo")), false);
  },

  "next/prev scroll one slide; next disables at the end; value-change fires": async ({ page, assert }) => {
    await page.eval(() => {
      window.__v = [];
      document.getElementById("ca-demo").addEventListener("castanet:value-change", (e) => window.__v.push([e.detail.index, e.detail.count]));
    });
    await page.click(next("ca-demo"));
    await settled(page, "ca-demo", 1);
    assert.equal(await page.eval((s) => document.querySelector(s).disabled, prev("ca-demo")), false);
    // The slide's content lines up with the viewport (item padding cancelled).
    const v = await rect(page, "#ca-demo [data-slot=carousel-content]");
    const card = await rect(page, "#ca-demo [data-slot=carousel-item]:nth-child(2) [data-slot=card]");
    assert.near(card.left, v.left + 4, 1.5);
    for (let i = 2; i <= 4; i++) {
      await page.click(next("ca-demo"));
      await settled(page, "ca-demo", i);
    }
    assert.equal(await page.eval((s) => document.querySelector(s).disabled, next("ca-demo")), true);
    await page.click(prev("ca-demo"));
    await settled(page, "ca-demo", 3);
    const ev = await page.eval(() => window.__v);
    assert.deepEqual(ev[0], [1, 5]);
    assert.deepEqual(ev[ev.length - 1], [3, 5]);
  },

  "prefers-reduced-motion: next jumps without a smooth scroll": async ({ page, assert }) => {
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    const r = await page.eval((s) => {
      const v = document.querySelector("#ca-demo [data-slot=carousel-content]");
      document.querySelector(s).click();
      return [v.scrollLeft, Castanet.carousel(document.getElementById("ca-demo")).scrollSnapList()[1]];
    }, next("ca-demo"));
    await page.send("Emulation.setEmulatedMedia", { features: [] });
    assert.near(r[0], r[1], 2, "scrollLeft is at the next snap synchronously");
  },

  "keyboard: ← and → on the region": async ({ page, assert }) => {
    await page.eval(() => document.querySelector("#ca-demo [data-slot=carousel-next]").focus());
    await page.press("ArrowRight");
    await settled(page, "ca-demo", 1);
    await page.press("ArrowLeft");
    await settled(page, "ca-demo", 0);
  },

  "keyboard: pressing Next to the end keeps focus in the carousel, so ← still works": async ({ page, assert }) => {
    await page.eval(() => document.querySelector("#ca-demo [data-slot=carousel-next]").focus());
    for (let i = 0; i < 4; i++) await page.press("Enter");
    await settled(page, "ca-demo", 4);
    assert.equal(await page.eval(() => document.activeElement.getAttribute("data-slot")), "carousel-previous");
    await page.press("ArrowLeft");
    await settled(page, "ca-demo", 3);
  },

  "sizes: one third shows three slides; the snap list trims to 3 positions": async ({ page, assert }) => {
    const v = await rect(page, "#ca-size [data-slot=carousel-content]");
    const s = await rect(page, "#ca-size [data-slot=carousel-item]");
    assert.near(s.width - 16, (v.width - 32) / 3, 1.5);
    const snaps = await page.eval(() => Castanet.carousel(document.getElementById("ca-size")).scrollSnapList());
    assert.equal(snaps.length, 3);
    await page.click(next("ca-size"));
    await page.click(next("ca-size"));
    await settled(page, "ca-size", 2);
    assert.equal(await page.eval((s) => document.querySelector(s).disabled, next("ca-size")), true);
  },

  "vertical: buttons above and below, rotated; next scrolls down": async ({ page, assert }) => {
    const c = await rect(page, "#ca-vertical");
    const p = await rect(page, prev("ca-vertical"));
    const n = await rect(page, next("ca-vertical"));
    assert.near(p.top, c.top - 48, 0.5);
    assert.near(n.bottom, c.bottom + 48, 0.5);
    assert.near(p.left + p.width / 2, c.left + c.width / 2, 0.5);
    assert.equal(await style(page, prev("ca-vertical"), "rotate"), "90deg");
    await page.click(next("ca-vertical"));
    await settled(page, "ca-vertical", 1);
    assert.ok((await page.eval(() => document.querySelector("#ca-vertical [data-slot=carousel-content]").scrollTop)) > 0);
  },

  "loop: buttons never disable; next on the last slide returns to the first": async ({ page, assert }) => {
    assert.equal(await page.eval((s) => document.querySelector(s).disabled, prev("ca-loop")), false);
    await page.click(prev("ca-loop"));
    await settled(page, "ca-loop", 2);
    await page.click(next("ca-loop"));
    await settled(page, "ca-loop", 0);
  },

  "mouse drag moves to the next slide and swallows the click": async ({ page, assert }) => {
    const r = await rect(page, "#ca-demo [data-slot=carousel-content]");
    const x = r.left + r.width * 0.7;
    const y = r.top + r.height / 2;
    await page.eval(() => {
      window.__clicks = 0;
      document.querySelector("#ca-demo [data-slot=carousel-content]").addEventListener("click", () => window.__clicks++);
    });
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 5; i++) await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x - i * 20, y, button: "left", buttons: 1 });
    assert.equal(await attr(page, "#ca-demo [data-slot=carousel-content]", "data-dragging"), "");
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x - 100, y, button: "left", buttons: 0, clickCount: 1 });
    await settled(page, "ca-demo", 1);
    assert.equal(await attr(page, "#ca-demo [data-slot=carousel-content]", "data-dragging"), null);
    assert.equal(await page.eval(() => window.__clicks), 0);
  },

  "API: scrollTo and canScroll*": async ({ page, assert }) => {
    await page.eval(() => Castanet.carousel(document.getElementById("ca-half")).scrollTo(2));
    await settled(page, "ca-half", 2);
    assert.equal(await page.eval(() => Castanet.carousel(document.getElementById("ca-half")).canScrollPrev()), true);
    assert.equal(await selected(page, "ca-half"), 2);
  },
};
