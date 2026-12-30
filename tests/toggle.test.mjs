// Toggle: markup, variants/sizes, click and keyboard toggling, disabled, form value, event.
import { attr, style } from "./lib/dom.mjs";

const focusOn = (page, sel) => page.eval((s) => document.querySelector(s).focus(), sel);

export default {
  "markup: button, aria-pressed and data-state off": async ({ page, assert }) => {
    assert.equal(await attr(page, "#toggle-bold", "data-slot"), "toggle");
    assert.equal(await attr(page, "#toggle-bold", "type"), "button");
    assert.equal(await attr(page, "#toggle-bold", "aria-pressed"), "false");
    assert.equal(await attr(page, "#toggle-bold", "data-state"), "off");
    assert.equal(await attr(page, "#toggle-pressed", "data-state"), "on");
  },

  "sizes: h-8/h-9/h-10 and min widths; outline has a border": async ({ page, assert }) => {
    for (const [id, h] of [["#toggle-sm", "32px"], ["#toggle-default", "36px"], ["#toggle-lg", "40px"]]) {
      assert.equal(await style(page, id, "height"), h, id);
      assert.equal(await style(page, id, "min-width"), h, id);
    }
    assert.equal(await style(page, "#toggle-italic", "border-top-width"), "1px");
    assert.equal(await style(page, "#toggle-bold", "border-top-width"), "0px");
  },

  "click toggles on and off, with the accent background and an event": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      document.addEventListener("castanet:pressed-change", (e) => window.__ev.push(e.detail.pressed));
    });
    const off = await style(page, "#toggle-bold", "background-color");
    await page.click("#toggle-bold");
    assert.equal(await attr(page, "#toggle-bold", "aria-pressed"), "true");
    assert.equal(await attr(page, "#toggle-bold", "data-state"), "on");
    await page.hover("h1");
    await page.settle();
    assert.notEqual(await style(page, "#toggle-bold", "background-color"), off, "pressed has bg-accent");
    await page.click("#toggle-bold");
    assert.equal(await attr(page, "#toggle-bold", "data-state"), "off");
    assert.deepEqual(await page.eval(() => window.__ev), [true, false]);
  },

  "keyboard: Space and Enter toggle": async ({ page, assert }) => {
    await focusOn(page, "#toggle-italic");
    await page.press(" ");
    assert.equal(await attr(page, "#toggle-italic", "aria-pressed"), "true");
    await page.press("Enter");
    assert.equal(await attr(page, "#toggle-italic", "aria-pressed"), "false");
  },

  "disabled does not toggle and is dimmed": async ({ page, assert }) => {
    await page.click("#toggle-disabled");
    assert.equal(await attr(page, "#toggle-disabled", "aria-pressed"), "false");
    assert.equal(await style(page, "#toggle-disabled", "opacity"), "0.5");
  },

  "form: a pressed toggle posts its value, an unpressed one does not": async ({ page, assert }) => {
    const data = () => page.eval(() => [...new FormData(document.getElementById("toggle-form")).entries()]);
    assert.deepEqual(await data(), [["bold", "on"]]);
    await page.click("#toggle-form-italic");
    await page.click("#toggle-form-bold");
    assert.deepEqual(await data(), [["italic", "yes"]]);
  },
};
