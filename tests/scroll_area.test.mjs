// Scroll Area: markup, custom scrollbars (thumb size/position), visibility per type, drag, track click, wheel.
const thumbOf = (id, o = "vertical") => `#${id} > [data-slot=scroll-area-scrollbar][data-orientation=${o}] > [data-slot=scroll-area-thumb]`;

async function drag(page, from, to) {
  await page.mouse("mouseMoved", from.x, from.y);
  await page.mouse("mousePressed", from.x, from.y);
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: to.x, y: to.y, button: "left", buttons: 1 });
  await page.mouse("mouseReleased", to.x, to.y);
}

export default {
  "markup: root, viewport and a vertical scrollbar with its thumb; JS takes over": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const r = document.getElementById("scroll-tags");
      return [r.dataset.slot, r.dataset.type, r.getAttribute("data-castanet-scrollbars"), [...r.children].map((c) => c.dataset.slot + (c.dataset.orientation ? ":" + c.dataset.orientation : "")), getComputedStyle(r.firstElementChild).scrollbarWidth];
    });
    assert.deepEqual(m, ["scroll-area", "hover", "custom", ["scroll-area-viewport", "scroll-area-scrollbar:vertical"], "none"]);
  },

  "hover type: hidden until the pointer enters, then a 10px bar with a proportional thumb": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state), "hidden");
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    const g = await page.eval(() => {
      const r = document.getElementById("scroll-tags"), v = r.firstElementChild, bar = r.children[1], t = bar.firstElementChild;
      const br = bar.getBoundingClientRect(), tr = t.getBoundingClientRect(), rr = r.getBoundingClientRect();
      return { w: br.width, right: rr.right - br.right, thumb: tr.height, expect: (br.height - 2) * v.clientHeight / v.scrollHeight, top: tr.top - br.top };
    });
    assert.equal(g.w, 10);
    assert.near(g.right, 1, 0.5); // the root's 1px border
    assert.near(g.thumb, g.expect, 1);
    assert.near(g.top, 1, 0.5);
  },

  "hover type hides again after the delay once the pointer leaves": async ({ page, assert }) => {
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    await page.mouse("mouseMoved", 5, 5);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(await page.eval(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state), "visible", "still visible before 600ms");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "hidden", { timeout: 2000 });
  },

  "the thumb follows the scroll position": async ({ page, assert }) => {
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    await page.eval(() => { const v = document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]"); v.scrollTop = v.scrollHeight; });
    await page.settle();
    const g = await page.eval((s) => { const t = document.querySelector(s).getBoundingClientRect(), b = document.querySelector(s).parentElement.getBoundingClientRect(); return b.bottom - t.bottom; }, thumbOf("scroll-tags"));
    assert.near(g, 1, 1);
  },

  "dragging the thumb scrolls the viewport": async ({ page, assert }) => {
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    const c = await page.center(thumbOf("scroll-tags"));
    await drag(page, c, { x: c.x, y: c.y + 60 });
    const st = await page.eval(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]").scrollTop);
    assert.ok(st > 100, `scrollTop ${st}`);
  },

  "pressing the track jumps there": async ({ page, assert }) => {
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    const p = await page.eval(() => { const b = document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.bottom - 3 }; });
    await page.click(p);
    const r = await page.eval(() => { const v = document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]"); return v.scrollTop / (v.scrollHeight - v.clientHeight); });
    assert.ok(r > 0.95, `ratio ${r}`);
  },

  "the wheel over the scrollbar scrolls the viewport": async ({ page, assert }) => {
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    const p = await page.center("#scroll-tags > [data-slot=scroll-area-scrollbar]");
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: p.x, y: p.y, deltaX: 0, deltaY: 120 });
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]").scrollTop > 0, { message: "viewport scrolled" });
  },

  "keyboard: the focusable viewport scrolls with the arrow keys and shows a focus ring": async ({ page, assert }) => {
    await page.eval(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]").focus());
    await page.press("Tab");
    await page.press("Shift+Tab");
    await page.press("ArrowDown");
    await page.press("ArrowDown");
    await page.settle();
    const r = await page.eval(() => { const v = document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]"); return { st: v.scrollTop, shadow: getComputedStyle(v).boxShadow, active: document.activeElement === v }; });
    assert.ok(r.active);
    assert.ok(r.st > 0);
    assert.match(r.shadow, /0px 0px 0px 3px/);
  },

  "types: always shows, auto shows when overflowing, scroll shows while scrolling, no overflow never": async ({ page, assert }) => {
    const st = () => page.eval(() => Object.fromEntries(["always", "auto", "scroll", "hover"].map((t) => [t, document.querySelector(`#scroll-type-${t} > [data-slot=scroll-area-scrollbar]`).dataset.state]).concat([["short", document.querySelector("#scroll-short > [data-slot=scroll-area-scrollbar]").dataset.state]])));
    assert.deepEqual(await st(), { always: "visible", auto: "visible", scroll: "hidden", hover: "hidden", short: "hidden" });
    await page.eval(() => { document.querySelector("#scroll-type-scroll > [data-slot=scroll-area-viewport]").scrollTop = 40; });
    await page.until(() => document.querySelector("#scroll-type-scroll > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    await page.until(() => document.querySelector("#scroll-type-scroll > [data-slot=scroll-area-scrollbar]").dataset.state === "hidden", { timeout: 2000, message: "hides after scrolling stops" });
    await page.hover("#scroll-short");
    await page.settle();
    assert.equal((await st()).short, "hidden");
  },

  "horizontal: a horizontal bar, sideways scrolling, and no vertical overflow": async ({ page, assert }) => {
    await page.hover("#scroll-horizontal");
    await page.until(() => document.querySelector("#scroll-horizontal > [data-orientation=horizontal]").dataset.state === "visible");
    const g = await page.eval(() => {
      const r = document.getElementById("scroll-horizontal"), v = r.firstElementChild, bar = r.querySelector(":scope > [data-orientation=horizontal]");
      const br = bar.getBoundingClientRect();
      return { h: br.height, ox: getComputedStyle(v).overflowX, vstate: r.querySelector(":scope > [data-orientation=vertical]").dataset.state, thumb: bar.firstElementChild.getBoundingClientRect().width, expect: (br.width - 2) * v.clientWidth / v.scrollWidth };
    });
    assert.equal(g.h, 10);
    assert.equal(g.ox, "scroll");
    assert.equal(g.vstate, "hidden");
    assert.near(g.thumb, g.expect, 1);
    const c = await page.center(thumbOf("scroll-horizontal", "horizontal"));
    await drag(page, c, { x: c.x + 80, y: c.y });
    assert.ok(await page.eval(() => document.querySelector("#scroll-horizontal > [data-slot=scroll-area-viewport]").scrollLeft) > 50);
  },

  "both axes: the bars leave the corner to each other": async ({ page, assert }) => {
    const g = await page.eval(() => {
      const r = document.getElementById("scroll-both");
      const v = r.querySelector(":scope > [data-orientation=vertical]").getBoundingClientRect();
      const h = r.querySelector(":scope > [data-orientation=horizontal]").getBoundingClientRect();
      return { vBottom: v.bottom, hTop: h.top, hRight: h.right, vLeft: v.left };
    });
    assert.near(g.vBottom, g.hTop, 0.5);
    assert.near(g.hRight, g.vLeft, 0.5);
  },

  "re-initialising does not bind twice": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(document); Castanet.init(document.getElementById("scroll-tags")); });
    await page.hover("#scroll-tags");
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-scrollbar]").dataset.state === "visible");
    const p = await page.center("#scroll-tags > [data-slot=scroll-area-scrollbar]");
    await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: p.x, y: p.y, deltaX: 0, deltaY: 50 });
    await page.until(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]").scrollTop > 0);
    await page.settle();
    assert.equal(await page.eval(() => document.querySelector("#scroll-tags > [data-slot=scroll-area-viewport]").scrollTop), 50);
  },

  "type always without overflow: the track shows but no thumb (Radix renders none)": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const host = document.createElement("div");
      host.innerHTML = document.getElementById("scroll-short").outerHTML.replace('id="scroll-short"', 'id="x-always"').replace('data-type="hover"', 'data-type="always"').replace(/ data-castanet-scrollbars="custom"/, "").replace(/ style="--radix[^"]*"/g, "");
      document.body.prepend(host);
      Castanet.init(host);
      const bar = document.querySelector("#x-always > [data-slot=scroll-area-scrollbar]");
      return { state: bar.dataset.state, thumb: getComputedStyle(bar.firstElementChild).display };
    });
    assert.deepEqual(r, { state: "visible", thumb: "none" });
  },

  "content added later and then resized still updates the bars": async ({ page, assert }) => {
    await page.eval(() => {
      const r = document.getElementById("scroll-type-auto"), v = r.firstElementChild;
      v.textContent = "";
      const d = document.createElement("div");
      d.style.height = "10px";
      v.appendChild(d);
    });
    await page.until(() => document.querySelector("#scroll-type-auto > [data-slot=scroll-area-scrollbar]").dataset.state === "hidden", { message: "no overflow: hidden" });
    await new Promise((r) => setTimeout(r, 300)); // let the insertion's observers run out first
    await page.eval(() => { document.querySelector("#scroll-type-auto > [data-slot=scroll-area-viewport] > div").style.height = "2000px"; });
    await page.until(() => document.querySelector("#scroll-type-auto > [data-slot=scroll-area-scrollbar]").dataset.state === "visible", { message: "the resized child makes it overflow" });
  },
};
