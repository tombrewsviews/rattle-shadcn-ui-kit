// Resizable: separator ARIA, initial layout, pointer drag, keyboard (window splitter pattern),
// min/max and collapsing, disabled handle, vertical groups, events.
import { attr, focused, rect, style } from "./lib/dom.mjs";

const width = async (page, sel) => (await rect(page, sel)).width;
const drag = async (page, sel, dx, dy = 0) => {
  const r = await rect(page, sel);
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 4; i++) {
    await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + (dx * i) / 4, y: y + (dy * i) / 4, button: "left", buttons: 1 });
  }
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x + dx, y: y + dy, button: "left", buttons: 0, clickCount: 1 });
};
const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);

export default {
  "markup: separator with orientation, value, controls; focusable": async ({ page, assert }) => {
    assert.equal(await attr(page, "#rz-demo", "aria-orientation"), "horizontal");
    assert.equal(await attr(page, "#rz-demo-handle", "role"), "separator");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-orientation"), "vertical");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-valuenow"), "50");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-controls"), "rz-demo-one");
    assert.equal(await attr(page, "#rz-demo-handle", "tabindex"), "0");
    assert.equal(await attr(page, "#rz-demo-inner-handle", "aria-orientation"), "horizontal");
    assert.equal(await style(page, "#rz-demo-handle", "cursor"), "col-resize");
    assert.equal(await style(page, "#rz-demo-inner-handle", "cursor"), "row-resize");
  },

  "layout: panels take their default sizes; the handle is a 1px line": async ({ page, assert }) => {
    const g = await width(page, "#rz-demo");
    const one = await width(page, "#rz-demo-one");
    assert.near(one, (g - 1) / 2, 1);
    assert.near(await width(page, "#rz-demo-handle"), 1, 0.01);
    const h = await rect(page, "#rz-vertical-header");
    const v = await rect(page, "#rz-vertical");
    assert.near(h.height, (v.height - 1 - 2) * 0.25, 1.5, "vertical 25%");
    const grip = await rect(page, "#rz-handle-grip .cn-resizable-handle-grip");
    assert.near(grip.width, 12, 0.5);
    assert.near(grip.height, 16, 0.5);
  },

  "pointer drag resizes the neighbours and fires value-change": async ({ page, assert }) => {
    await page.eval(() => {
      window.__l = null;
      document.getElementById("rz-demo").addEventListener("castanet:value-change", (e) => (window.__l = e.detail.layout));
    });
    const before = await width(page, "#rz-demo-one");
    await drag(page, "#rz-demo-handle", 60);
    const after = await width(page, "#rz-demo-one");
    assert.near(after - before, 60, 2);
    const layout = await page.eval(() => window.__l);
    assert.equal(layout.length, 2);
    assert.near(layout[0] + layout[1], 100, 0.01);
    assert.ok(layout[0] > 60, "first panel grew");
    assert.equal(await attr(page, "#rz-demo-handle", "data-resize-handle-state"), "inactive");
    assert.equal(await focused(page), "#rz-demo-handle");
  },

  "vertical drag resizes heights": async ({ page, assert }) => {
    const before = (await rect(page, "#rz-vertical-header")).height;
    await drag(page, "#rz-vertical-handle", 0, 40);
    const after = (await rect(page, "#rz-vertical-header")).height;
    assert.near(after - before, 40, 2);
  },

  "keyboard: arrows step 10%, Home/End go to min/max": async ({ page, assert }) => {
    await focusOn(page, "#rz-demo-handle");
    await page.press("ArrowRight");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-valuenow"), "60");
    await page.press("ArrowLeft");
    await page.press("ArrowLeft");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-valuenow"), "40");
    await page.press("End");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-valuenow"), "100");
    await page.press("Home");
    assert.equal(await attr(page, "#rz-demo-handle", "aria-valuenow"), "0");
    await focusOn(page, "#rz-vertical-handle");
    await page.press("ArrowDown");
    assert.equal(await attr(page, "#rz-vertical-handle", "aria-valuenow"), "35", "↓ grows the top panel");
    await page.press("ArrowRight");
    assert.equal(await attr(page, "#rz-vertical-handle", "aria-valuenow"), "35", "← → ignored in a vertical group");
  },

  "limits: min/max clamp, collapsible snaps to its collapsed size; Enter collapses and restores": async ({ page, assert }) => {
    const h = "#rz-limits-handle-1";
    assert.equal(await attr(page, h, "aria-valuemin"), "5");
    assert.equal(await attr(page, h, "aria-valuemax"), "40");
    await focusOn(page, h);
    await page.press("End");
    assert.equal(await attr(page, h, "aria-valuenow"), "40");
    await page.press("ArrowRight");
    assert.equal(await attr(page, h, "aria-valuenow"), "40", "max");
    await page.press("Enter");
    assert.equal(await attr(page, h, "aria-valuenow"), "5", "collapsed");
    await page.press("Enter");
    assert.equal(await attr(page, h, "aria-valuenow"), "40", "restored");
    await page.press("Home");
    assert.equal(await attr(page, h, "aria-valuenow"), "5");
    await page.press("ArrowRight");
    assert.equal(await attr(page, h, "aria-valuenow"), "15", "out of collapsed lands on min");
    // Drag far left: snaps to collapsed, never between 5 and 15.
    await drag(page, h, -30);
    const v = Number(await attr(page, h, "aria-valuenow"));
    assert.ok(v === 5 || v >= 15, `snapped, got ${v}`);
    // The main panel's min (30%) stops the second handle.
    await focusOn(page, "#rz-limits-handle-2");
    await page.press("Home");
    const layout = await page.eval(() => Castanet.resizable(document.getElementById("rz-limits")).getLayout());
    assert.ok(layout[1] >= 30 - 1e-6, `main >= 30, got ${layout[1]}`);
    assert.near(layout.reduce((a, b) => a + b, 0), 100, 0.01);
  },

  "disabled handle: not focusable, no drag": async ({ page, assert }) => {
    assert.equal(await attr(page, "#rz-disabled-handle", "tabindex"), null);
    assert.equal(await attr(page, "#rz-disabled-handle", "aria-disabled"), "true");
    const before = await page.eval(() => Castanet.resizable(document.getElementById("rz-disabled")).getLayout());
    await drag(page, "#rz-disabled-handle", 50);
    const after = await page.eval(() => Castanet.resizable(document.getElementById("rz-disabled")).getLayout());
    assert.deepEqual(after, before);
  },

  "focus ring on the handle": async ({ page, assert }) => {
    await focusOn(page, "#rz-demo-handle");
    await page.press("ArrowRight");
    assert.notEqual(await style(page, "#rz-demo-handle", "box-shadow"), "none");
  },
};
