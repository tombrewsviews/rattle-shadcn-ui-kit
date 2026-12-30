// Checkbox: native input, data-state mirroring, indicator, keyboard/pointer, label, form.
import { attr, axName, focused, style } from "./lib/dom.mjs";

const color = (page, v) =>
  page.eval((v) => {
    const p = document.createElement("div");
    p.style.color = `var(${v})`;
    document.body.append(p);
    return getComputedStyle(p).color;
  }, v);

export default {
  "choice card: the checkbox is named by the card's title and description": async ({ page, assert }) => {
    assert.match(await axName(page, "#cb-card"), /^Enable notifications/);
  },

  "markup: native checkbox with role, data-slot, data-state, 16px rounded-[4px]": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const c = document.getElementById("cb-terms");
      const b = c.getBoundingClientRect();
      return { type: c.type, role: c.getAttribute("role"), slot: c.dataset.slot, state: c.dataset.state, w: b.width, h: b.height, radius: getComputedStyle(c).borderTopLeftRadius, peer: c.classList.contains("peer") };
    });
    assert.deepEqual(r, { type: "checkbox", role: "checkbox", slot: "checkbox", state: "unchecked", w: 16, h: 16, radius: "4px", peer: true });
  },

  "checked: primary background and a 14px check indicator": async ({ page, assert }) => {
    assert.equal(await style(page, "#cb-checked", "background-color"), await color(page, "--primary"));
    const after = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("cb-checked"), "::after");
      return { content: cs.content, w: cs.width, h: cs.height, bg: cs.backgroundColor, clip: cs.clipPath.startsWith("polygon") };
    });
    assert.equal(after.content, '""');
    assert.equal(after.w, "14px");
    assert.equal(after.h, "14px");
    assert.equal(after.bg, await color(page, "--primary-foreground"));
    assert.ok(after.clip);
    assert.equal(await style(page, "#cb-terms", "content", "::after"), "none", "no indicator when unchecked");
  },

  "click toggles, syncs data-state and emits castanet:checked-change": async ({ page, assert }) => {
    await page.eval(() => {
      window.__events = [];
      document.addEventListener("castanet:checked-change", (e) => window.__events.push(e.detail.checked));
    });
    await page.click("#cb-terms");
    assert.equal(await attr(page, "#cb-terms", "data-state"), "checked");
    await page.click("#cb-terms");
    assert.equal(await attr(page, "#cb-terms", "data-state"), "unchecked");
    assert.deepEqual(await page.eval(() => window.__events), [true, false]);
  },

  "Space toggles; keyboard focus shows the ring; Enter does not toggle": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("cb-terms").focus());
    await page.press(" ");
    assert.equal(await attr(page, "#cb-terms", "data-state"), "checked");
    await page.press("Enter");
    assert.equal(await attr(page, "#cb-terms", "data-state"), "checked");
    await page.settle();
    assert.match(await style(page, "#cb-terms", "box-shadow"), /3px/);
  },

  "clicking the label toggles it": async ({ page, assert }) => {
    await page.click('label[for="cb-terms"]');
    assert.equal(await page.eval(() => document.getElementById("cb-terms").checked), true);
    assert.equal(await attr(page, "#cb-terms", "data-state"), "checked");
  },

  "indeterminate: property set from data-state, click clears it to checked": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.getElementById("cb-mixed").indeterminate), true);
    assert.equal(await attr(page, "#cb-mixed", "data-state"), "indeterminate");
    assert.equal(await style(page, "#cb-mixed", "content", "::after"), '""', "shows the indicator, as Radix");
    await page.click("#cb-mixed");
    assert.equal(await attr(page, "#cb-mixed", "data-state"), "checked");
    assert.equal(await page.eval(() => document.getElementById("cb-mixed").indeterminate), false);
  },

  "disabled: dimmed, not toggled by a click, label dimmed via peer": async ({ page, assert }) => {
    assert.equal(await style(page, "#cb-disabled", "opacity"), "0.5");
    assert.equal(await style(page, 'label[for="cb-disabled"]', "opacity"), "0.5");
    await page.click("#cb-disabled");
    assert.equal(await attr(page, "#cb-disabled", "data-state"), "unchecked");
  },

  "invalid: destructive border": async ({ page, assert }) => {
    assert.equal(await style(page, "#cb-invalid", "border-top-color"), await color(page, "--destructive"));
  },

  "choice card follows data-state (has-data-[state=checked])": async ({ page, assert }) => {
    const card = '[data-demo^="choice-card"] [data-slot="field-label"]';
    const on = await style(page, card, "border-top-color");
    assert.equal(on, await color(page, "--primary"));
    await page.click("#cb-card");
    assert.notEqual(await style(page, card, "border-top-color"), on);
  },

  "form: submits checked values; reset re-syncs data-state": async ({ page, assert }) => {
    await page.click("#cb-item-desktop");
    const vals = await page.eval(() => new FormData(document.getElementById("cb-form")).getAll("items"));
    assert.deepEqual(vals, ["recents", "home", "desktop"]);
    await page.eval(() => document.getElementById("cb-form").reset());
    await page.until(() => document.getElementById("cb-item-desktop").dataset.state === "unchecked");
  },

  "re-init is idempotent": async ({ page, assert }) => {
    await page.eval(() => {
      Castanet.init();
      Castanet.init(document.getElementById("cb-terms"));
    });
    await page.click("#cb-terms");
    assert.equal(await attr(page, "#cb-terms", "data-state"), "checked");
    assert.equal(await focused(page), "#cb-terms");
  },
};
