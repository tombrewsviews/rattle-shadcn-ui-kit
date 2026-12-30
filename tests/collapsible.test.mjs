// Collapsible: ARIA wiring, toggle by pointer and keyboard, hidden="until-found", find-in-page
// reveal, disabled, id-targeted trigger, events.
import { attr, focused } from "./lib/dom.mjs";

const hidden = (page, sel) => page.eval((s) => document.querySelector(s).getAttribute("hidden"), sel);
const visible = (page, sel) => page.eval((s) => document.querySelector(s).getBoundingClientRect().height > 0, sel);

export default {
  "markup: trigger controls the content; closed content is hidden until found": async ({ page, assert }) => {
    assert.equal(await attr(page, "#co-demo", "data-slot"), "collapsible");
    assert.equal(await attr(page, "#co-demo-trigger", "aria-expanded"), "false");
    assert.equal(await attr(page, "#co-demo-trigger", "aria-controls"), "co-demo-content");
    assert.equal(await hidden(page, "#co-demo-content"), "until-found");
    assert.equal(await visible(page, "#co-demo-content"), false);
    assert.equal(await attr(page, "#co-open-content", "data-state"), "open");
    assert.equal(await hidden(page, "#co-open-content"), null);
  },

  "click opens and closes; data-state on root, trigger and content; events": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      const r = document.getElementById("co-demo");
      r.addEventListener("castanet:open", () => window.__ev.push("open"));
      r.addEventListener("castanet:close", () => window.__ev.push("close"));
    });
    await page.click("#co-demo-trigger");
    assert.equal(await attr(page, "#co-demo-trigger", "aria-expanded"), "true");
    for (const s of ["#co-demo", "#co-demo-trigger", "#co-demo-content"]) assert.equal(await attr(page, s, "data-state"), "open", s);
    assert.equal(await visible(page, "#co-demo-content"), true);
    assert.ok((await page.eval(() => document.getElementById("co-demo-content").style.getPropertyValue("--radix-collapsible-content-height"))).endsWith("px"));
    await page.click("#co-demo-trigger");
    await page.until(() => document.getElementById("co-demo-content").getAttribute("hidden") === "until-found");
    assert.equal(await attr(page, "#co-demo", "data-state"), "closed");
    assert.deepEqual(await page.eval(() => window.__ev), ["open", "close"]);
  },

  "keyboard: Enter and Space on the trigger toggle, focus stays": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("co-plain-trigger").focus());
    await page.press("Enter");
    assert.equal(await attr(page, "#co-plain-content", "data-state"), "open");
    await page.press(" ");
    assert.equal(await attr(page, "#co-plain-content", "data-state"), "closed");
    assert.equal(await focused(page), "#co-plain-trigger");
  },

  "find-in-page (beforematch) opens the content": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("co-plain-content").dispatchEvent(new Event("beforematch")));
    assert.equal(await attr(page, "#co-plain-content", "data-state"), "open");
    assert.equal(await attr(page, "#co-plain-trigger", "aria-expanded"), "true");
  },

  "disabled: the trigger is disabled and nothing opens": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("co-disabled-trigger").disabled), true);
    await page.click("#co-disabled-trigger");
    assert.equal(await attr(page, "#co-disabled", "data-state"), "closed");
  },

  "a trigger outside any root toggles the content it names": async ({ page, assert }) => {
    await page.click("#co-target-trigger");
    assert.equal(await attr(page, "#co-target-content", "data-state"), "open");
    assert.equal(await attr(page, "#co-target-trigger", "aria-expanded"), "true");
    assert.equal(await visible(page, "#co-target-content"), true);
  },

  "re-init is idempotent (one toggle per click)": async ({ page, assert }) => {
    await page.eval(() => { Castanet.init(); Castanet.init(document.getElementById("co-demo")); });
    await page.click("#co-demo-trigger");
    assert.equal(await attr(page, "#co-demo-content", "data-state"), "open");
  },
};
