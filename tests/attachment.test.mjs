// Attachment: markup, states (dashed idle, error tint, shimmer while uploading), sizes,
// vertical tiles, image media dimming, actions (Button ghost icon-xs, above the trigger), the
// stretched trigger (pointer + keyboard), the scrolling group, and the composer row alignment.
import { attr, focused, rect, style } from "./lib/dom.mjs";

export default {
  "markup: data-slot, data-state, data-size, data-orientation and part slots": async ({ page, assert }) => {
    assert.equal(await attr(page, "#attachment-done", "data-slot"), "attachment");
    assert.equal(await attr(page, "#attachment-done", "data-state"), "done");
    assert.equal(await attr(page, "#attachment-done", "data-size"), "default");
    assert.equal(await attr(page, "#attachment-done", "data-orientation"), "horizontal");
    const slots = await page.eval(() => [...document.querySelectorAll("#attachment-done [data-slot]")].map((e) => e.dataset.slot));
    for (const s of ["attachment-media", "attachment-content", "attachment-title", "attachment-description", "attachment-actions", "attachment-action"]) assert.ok(slots.includes(s), s);
    const action = await page.eval(() => { const b = document.querySelector("#attachment-done [data-slot=attachment-action]"); return [b.tagName, b.dataset.variant, b.dataset.size, b.getAttribute("aria-label"), b.className]; });
    assert.deepEqual(action, ["BUTTON", "ghost", "icon-xs", "Remove report.pdf", "cn-button cn-attachment-action"]);
    assert.equal(await attr(page, "#attachment-done [data-slot=attachment-media]", "data-variant"), "icon");
  },

  "states: idle dashed, error tint, uploading shimmers, done plain": async ({ page, assert }) => {
    assert.equal(await style(page, "#attachment-idle", "border-top-style"), "dashed");
    assert.equal(await style(page, "#attachment-done", "border-top-style"), "solid");
    assert.notEqual(await style(page, "#attachment-error", "border-top-color"), await style(page, "#attachment-done", "border-top-color"));
    assert.notEqual(await style(page, "#attachment-error [data-slot=attachment-media]", "color"), await style(page, "#attachment-done [data-slot=attachment-media]", "color"));
    assert.notEqual(await style(page, "#attachment-error [data-slot=attachment-description]", "color"), await style(page, "#attachment-done [data-slot=attachment-description]", "color"));
    assert.notEqual(await style(page, "#attachment-uploading [data-slot=attachment-title]", "animation-name"), "none");
    assert.notEqual(await style(page, "#attachment-processing [data-slot=attachment-title]", "animation-name"), "none");
    assert.equal(await style(page, "#attachment-done [data-slot=attachment-title]", "animation-name"), "none");
    assert.equal(await style(page, "#attachment-done [data-slot=attachment-title]", "text-overflow"), "ellipsis");
  },

  "sizes: media 40/32/28px, padding and radius per size": async ({ page, assert }) => {
    const m = await page.eval(() => ["default", "sm", "xs"].map((s) => document.querySelector(`#attachment-size-${s} [data-slot=attachment-media]`).getBoundingClientRect().width));
    assert.deepEqual(m, [40, 32, 28]);
    assert.equal(await style(page, "#attachment-size-default", "padding-top"), "8px");
    assert.equal(await style(page, "#attachment-size-sm", "padding-top"), "6px");
    assert.equal(await style(page, "#attachment-size-xs", "padding-top"), "4px");
    assert.equal(await style(page, "#attachment-size-default", "border-top-left-radius"), "14px", "rounded-xl");
    assert.equal(await style(page, "#attachment-size-xs", "border-top-left-radius"), "10px", "rounded-lg");
    const icon = await rect(page, "#attachment-size-xs [data-slot=attachment-media] svg");
    assert.equal(icon.width, 14, "size-3.5 at xs");
    const h = await rect(page, "#attachment-size-default");
    assert.near(h.height, 58, 1, "40px media + 2*8 padding + 2px border");
    assert.ok((await rect(page, "#attachment-done")).width >= 160, "min-w-40");
  },

  "vertical: a 120px tile with full-width media and 24px icon; actions top-right": async ({ page, assert }) => {
    const t = await rect(page, "#attachment-vertical-done");
    const media = await rect(page, "#attachment-vertical-done [data-slot=attachment-media]");
    const icon = await rect(page, "#attachment-vertical-done [data-slot=attachment-media] svg");
    const act = await rect(page, "#attachment-vertical-done [data-slot=attachment-actions]");
    assert.equal(t.width, 120, "w-30 with content");
    assert.near(media.width, t.width - 2 - 16, 1, "w-full inside p-2");
    assert.equal(icon.width, 24);
    assert.near(t.right - act.right, 12, 1, "right-3");
    assert.near(act.top - t.top, 12, 1, "top-3");
    assert.equal(await style(page, "#attachment-vertical-done [data-slot=attachment-actions]", "position"), "absolute");
    assert.equal((await rect(page, "#attachment-image-only")).width, 96, "w-24 without content");
  },

  "image media: object-cover thumbnail, dimmed until done": async ({ page, assert }) => {
    assert.equal(await style(page, "#attachment-image [data-slot=attachment-media]", "opacity"), "1");
    assert.equal(await style(page, "#attachment-image-uploading [data-slot=attachment-media]", "opacity"), "0.6");
    assert.equal(await style(page, "#attachment-image img", "object-fit"), "cover");
    const img = await rect(page, "#attachment-image img");
    assert.equal(img.width, img.height);
  },

  "trigger: covers the chip, under the actions; Tab order trigger then action; hover tint": async ({ page, assert }) => {
    await page.center("#attachment-trigger");
    const t = await rect(page, "#attachment-trigger-button");
    const chip = await rect(page, "#attachment-trigger");
    assert.near(t.width, chip.width - 2, 1);
    assert.near(t.height, chip.height - 2, 1);
    const act = await rect(page, "#attachment-trigger [data-slot=attachment-action]");
    const hit = await page.eval((x, y) => document.elementFromPoint(x, y).closest("[data-slot]").dataset.slot, act.left + act.width / 2, act.top + act.height / 2);
    assert.equal(hit, "attachment-action", "actions are above the trigger (z-20 > z-10)");
    const mid = await page.eval((x, y) => document.elementFromPoint(x, y).dataset.slot, chip.left + 20, chip.top + chip.height / 2);
    assert.equal(mid, "attachment-trigger");
    await page.eval(() => {
      window.__clicked = 0;
      document.getElementById("attachment-trigger-button").addEventListener("click", () => window.__clicked++);
    });
    await page.click({ x: chip.left + 20, y: chip.top + chip.height / 2 });
    assert.equal(await page.eval(() => window.__clicked), 1);
    await page.eval(() => document.getElementById("attachment-trigger-button").focus());
    await page.press("Enter");
    assert.equal(await page.eval(() => window.__clicked), 2);
    await page.press("Tab");
    assert.equal(await page.eval(() => document.activeElement.dataset.slot), "attachment-action");
    await page.mouse("mouseMoved", chip.left + 20, chip.top + chip.height / 2);
    await page.until(() => getComputedStyle(document.getElementById("attachment-trigger")).backgroundColor !== getComputedStyle(document.getElementById("attachment-done")).backgroundColor, { message: "no hover tint" });
    assert.equal(await page.eval(() => document.querySelector("#attachment-trigger-link [data-slot=attachment-trigger]").tagName), "A");
  },

  "focus-within ring on the chip": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("attachment-trigger-button").focus());
    assert.equal(await focused(page), "#attachment-trigger-button");
    assert.notEqual(await style(page, "#attachment-trigger", "box-shadow"), "none");
  },

  "group: one scrolling, snapping row; attachments don't shrink": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const g = document.getElementById("attachment-group");
      const cs = getComputedStyle(g);
      const kids = [...g.children];
      return { overflow: cs.overflowX, snap: cs.scrollSnapType, sw: g.scrollWidth, cw: g.clientWidth, tops: new Set(kids.map((k) => Math.round(k.getBoundingClientRect().top))).size, flex: getComputedStyle(kids[0]).flexShrink, align: getComputedStyle(kids[0]).scrollSnapAlign, bar: cs.scrollbarWidth };
    });
    assert.equal(s.overflow, "auto");
    assert.equal(s.snap, "x mandatory");
    assert.ok(s.sw > s.cw, "overflows");
    assert.equal(s.tops, 1);
    assert.equal(s.flex, "0");
    assert.equal(s.align, "start");
    assert.equal(s.bar, "none");
  },
};
