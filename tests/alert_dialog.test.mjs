// Alert Dialog: native <dialog role="alertdialog"> + Castanet.modal; focus starts on Cancel,
// the backdrop never dismisses, Action/Cancel close, size and media layouts.
import { attr, focused, isShown } from "./lib/dom.mjs";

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
  "opens as an alertdialog, focus on Cancel, labelled and described": async ({ page, assert }) => {
    assert.equal(await isShown(page, "#ad-demo"), false);
    await open(page, "#open-demo", "ad-demo");
    assert.equal(await attr(page, "#ad-demo", "role"), "alertdialog");
    assert.equal(await focused(page), "#ad-demo-cancel");
    assert.equal(await attr(page, "#open-demo", "aria-expanded"), "true");
    assert.equal(await attr(page, "#open-demo", "data-state"), "open");
    const names = await page.eval(() => {
      const d = document.getElementById("ad-demo");
      return {
        label: document.getElementById(d.getAttribute("aria-labelledby")).textContent,
        desc: document.getElementById(d.getAttribute("aria-describedby")).dataset.slot,
      };
    });
    assert.equal(names.label, "Are you absolutely sure?");
    assert.equal(names.desc, "alert-dialog-description");
  },

  "a backdrop click does not close it; Esc does, with the exit animation and focus return": async ({ page, assert }) => {
    await open(page, "#open-demo", "ad-demo");
    await page.click({ x: 8, y: 8 });
    await page.settle();
    assert.equal(await isShown(page, "#ad-demo"), true, "still open after a backdrop click");
    await watchClose(page, "ad-demo");
    await page.press("Escape");
    const mid = await closing(page);
    assert.equal(mid.state, "closed");
    assert.equal(mid.open, true, "still open while animating out");
    assert.ok(mid.anims > 0, "an exit animation runs");
    await closed(page, "ad-demo");
    assert.equal(await focused(page), "#open-demo");
    assert.equal(await attr(page, "#open-demo", "aria-expanded"), "false");
  },

  "Cancel and Action close it and fire castanet:close": async ({ page, assert }) => {
    await page.eval(() => {
      window.__closes = 0;
      document.getElementById("ad-demo").addEventListener("castanet:close", () => window.__closes++);
    });
    await open(page, "#open-demo", "ad-demo");
    await page.click("#ad-demo-cancel");
    await closed(page, "ad-demo");
    await open(page, "#open-demo", "ad-demo");
    await page.click("#ad-demo-action");
    await closed(page, "ad-demo");
    assert.equal(await page.eval(() => window.__closes), 2);
    assert.equal(await focused(page), "#open-demo");
  },

  "Tab and Shift+Tab cycle between Cancel and Action": async ({ page, assert }) => {
    await open(page, "#open-demo", "ad-demo");
    await page.press("Tab");
    assert.equal(await focused(page), "#ad-demo-action");
    await page.press("Tab");
    assert.equal(await focused(page), "#ad-demo-cancel");
    await page.press("Shift+Tab");
    assert.equal(await focused(page), "#ad-demo-action");
    await page.press("Enter");
    await closed(page, "ad-demo");
  },

  "default size: centred, max-w-lg, buttons in a right-aligned row": async ({ page, assert, theme }) => {
    await open(page, "#open-demo", "ad-demo");
    const r = await page.eval(() => {
      const d = document.getElementById("ad-demo");
      const b = d.getBoundingClientRect().toJSON();
      const cancel = document.getElementById("ad-demo-cancel").getBoundingClientRect().toJSON();
      const action = document.getElementById("ad-demo-action").getBoundingClientRect().toJSON();
      const cs = getComputedStyle(d);
      return { b, cancel, action, vw: innerWidth, vh: innerHeight, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, align: getComputedStyle(d.querySelector("[data-slot=alert-dialog-header]")).textAlign };
    });
    assert.near(r.b.left + r.b.width / 2, r.vw / 2, 2);
    assert.near(r.b.top + r.b.height / 2, r.vh / 2, 2);
    assert.near(r.b.width, 512, 1, "sm:max-w-lg");
    assert.equal(r.radius, "10px", "rounded-lg");
    assert.equal(r.align, "left", "header text-left at sm and up");
    assert.near(r.cancel.top, r.action.top, 0.5, "one row");
    assert.ok(r.cancel.right < r.action.left, "Cancel before Action");
    assert.near(r.action.right, r.b.right - 24, 1, "right-aligned inside p-6");
    assert.notEqual(r.bg, theme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)");
  },

  "size sm: max-w-xs, centred header, two equal footer columns": async ({ page, assert }) => {
    await open(page, "#open-small", "ad-small");
    const r = await page.eval(() => {
      const d = document.getElementById("ad-small");
      const [a, b] = [...d.querySelectorAll("[data-slot=alert-dialog-footer] > *")].map((x) => x.getBoundingClientRect().toJSON());
      return { w: d.getBoundingClientRect().width, a, b, align: getComputedStyle(d.querySelector("[data-slot=alert-dialog-header]")).textAlign, size: d.dataset.size };
    });
    assert.equal(r.size, "sm");
    assert.near(r.w, 320, 1, "max-w-xs");
    assert.equal(r.align, "center");
    assert.near(r.a.width, r.b.width, 1, "grid-cols-2");
    assert.near(r.a.top, r.b.top, 0.5);
  },

  "media: beside the title at the default size, above it at sm": async ({ page, assert }) => {
    await open(page, "#open-media", "ad-media");
    const big = await page.eval(() => {
      const d = document.getElementById("ad-media");
      const m = d.querySelector("[data-slot=alert-dialog-media]").getBoundingClientRect().toJSON();
      const t = d.querySelector("[data-slot=alert-dialog-title]").getBoundingClientRect().toJSON();
      return { m, t };
    });
    assert.near(big.m.width, 64, 0.5, "size-16");
    assert.ok(big.t.left >= big.m.right + 23, "title in the second column, gap-x-6");
    assert.near(big.t.top, big.m.top, 1, "same row");
    await page.press("Escape");
    await closed(page, "ad-media");
    await open(page, "#open-small-media", "ad-small-media");
    const small = await page.eval(() => {
      const d = document.getElementById("ad-small-media");
      const m = d.querySelector("[data-slot=alert-dialog-media]").getBoundingClientRect().toJSON();
      const t = d.querySelector("[data-slot=alert-dialog-title]").getBoundingClientRect().toJSON();
      const svg = d.querySelector("[data-slot=alert-dialog-media] svg").getBoundingClientRect().toJSON();
      return { m, t, svg };
    });
    assert.ok(small.t.top >= small.m.bottom, "title below the media");
    assert.near(small.m.left + small.m.width / 2, small.t.left + small.t.width / 2, 1, "centred");
    assert.near(small.svg.width, 32, 0.5, "icons size-8");
  },

  "destructive action and ghost cancel use the button variants": async ({ page, assert }) => {
    await open(page, "#open-destructive", "ad-destructive");
    const v = await page.eval(() => {
      const d = document.getElementById("ad-destructive");
      return [...d.querySelectorAll(".cn-button")].map((b) => b.dataset.variant);
    });
    assert.deepEqual(v, ["ghost", "destructive"]);
    assert.equal(await focused(page), "button:Cancel");
  },

  "a submit Action in <form method=dialog> closes with its value": async ({ page, assert }) => {
    await open(page, "#open-submit", "ad-submit");
    await page.click("#ad-submit-action");
    assert.equal(await page.eval(() => document.getElementById("ad-submit").dataset.state), "closed");
    await closed(page, "ad-submit");
    assert.equal(await page.eval(() => document.getElementById("ad-submit").returnValue), "archive");
  },

  "a link Action navigates": async ({ page, assert }) => {
    await open(page, "#open-link", "ad-link");
    assert.equal(await page.eval(() => document.getElementById("ad-link-action").tagName), "A");
    await page.click("#ad-link-action");
    await page.until(() => location.hash === "#left");
  },

  "row triggers share one dialog by id and focus returns to the row": async ({ page, assert }) => {
    await open(page, "#row-delete-2", "ad-row");
    assert.equal(await attr(page, "#row-delete-2", "aria-expanded"), "true");
    assert.equal(await attr(page, "#row-delete-3", "aria-expanded"), "false", "only the opener is expanded");
    await page.press("Escape");
    await closed(page, "ad-row");
    assert.equal(await attr(page, "#row-delete-2", "aria-expanded"), "false");
    assert.equal(await focused(page), "#row-delete-2");
    await open(page, "#row-delete-3", "ad-row");
    await page.press("Escape");
    await closed(page, "ad-row");
    assert.equal(await focused(page), "#row-delete-3");
  },
};
