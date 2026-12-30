// Radio Group: native radios, data-state, roving keyboard, pointer, indicator, form.
import { attr, axName, focused, style } from "./lib/dom.mjs";

const states = (page, sel) => page.eval((s) => [...document.querySelectorAll(`${s} [data-slot="radio-group-item"]`)].map((r) => r.dataset.state), sel);

export default {
  "choice cards: each radio is named by its card": async ({ page, assert }) => {
    for (const [id, name] of [["starter", "Starter"], ["pro", "Pro"], ["enterprise", "Enterprise"]]) {
      assert.match(await axName(page, `#rg-plan-${id}`), new RegExp(`^${name}`));
    }
  },

  "markup: radiogroup root (grid gap-3) and 16px round radio items": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const g = document.getElementById("rg-density");
      const i = document.getElementById("rg-comfortable");
      const b = i.getBoundingClientRect();
      return { role: g.getAttribute("role"), slot: g.dataset.slot, display: getComputedStyle(g).display, gap: getComputedStyle(g).rowGap, label: g.getAttribute("aria-label"), type: i.type, irole: i.getAttribute("role"), islot: i.dataset.slot, w: b.width, h: b.height, radius: parseFloat(getComputedStyle(i).borderTopLeftRadius) >= 8 };
    });
    assert.deepEqual(r, { role: "radiogroup", slot: "radio-group", display: "grid", gap: "12px", label: "Density", type: "radio", irole: "radio", islot: "radio-group-item", w: 16, h: 16, radius: true });
  },

  "checked item shows the 8px primary dot": async ({ page, assert }) => {
    const dot = await page.eval(() => {
      const cs = getComputedStyle(document.getElementById("rg-comfortable"), "::after");
      const p = document.createElement("div");
      p.style.backgroundColor = "var(--primary)";
      document.body.append(p);
      return { content: cs.content, w: cs.width, bg: cs.backgroundColor, primary: getComputedStyle(p).backgroundColor };
    });
    assert.equal(dot.content, '""');
    assert.equal(dot.w, "8px");
    assert.equal(dot.bg, dot.primary);
    assert.equal(await style(page, "#rg-default", "content", "::after"), "none");
  },

  "click checks one item and unchecks the others; value-change event": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      document.getElementById("rg-density").addEventListener("castanet:value-change", (e) => window.__ev.push(e.detail.value));
    });
    await page.click("#rg-compact");
    assert.deepEqual(await states(page, "#rg-density"), ["unchecked", "unchecked", "checked"]);
    await page.click('label[for="rg-default"]');
    assert.deepEqual(await states(page, "#rg-density"), ["checked", "unchecked", "unchecked"]);
    assert.deepEqual(await page.eval(() => window.__ev), ["compact", "default"]);
  },

  "keyboard: Tab enters on the checked item, arrows move and check, wrap": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("rg-default").closest(".demo-preview").setAttribute("tabindex", "-1"));
    await page.eval(() => document.querySelector('[data-demo="default"] .demo-preview').focus());
    await page.press("Tab");
    assert.equal(await focused(page), "#rg-comfortable");
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#rg-compact");
    assert.deepEqual(await states(page, "#rg-density"), ["unchecked", "unchecked", "checked"]);
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#rg-default", "wraps");
    await page.press("ArrowUp");
    assert.equal(await focused(page), "#rg-compact");
    await page.settle();
    assert.match(await style(page, "#rg-compact", "box-shadow"), /3px/);
  },

  "arrow keys skip a disabled item": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("rg-d-pro").focus());
    await page.press("ArrowDown");
    assert.equal(await focused(page), "#rg-d-free");
    assert.equal(await style(page, "#rg-d-team", "opacity"), "0.5");
  },

  "disabled group, invalid items": async ({ page, assert }) => {
    const dis = await page.eval(() => document.querySelector('[data-demo="disabled-group"] [data-slot="radio-group"]').getAttribute("aria-disabled"));
    assert.equal(dis, "true");
    const [border, d] = await page.eval(() => {
      const p = document.createElement("div");
      p.style.color = "var(--destructive)";
      document.body.append(p);
      return [getComputedStyle(document.getElementById("rg-i-yes")).borderTopColor, getComputedStyle(p).color];
    });
    assert.equal(border, d);
  },

  "form submits the checked value; choice cards follow the checked item": async ({ page, assert }) => {
    await page.click("#rg-n-all");
    assert.equal(await page.eval(() => new FormData(document.getElementById("rg-form")).get("type")), "all");
    const proCard = '[for="rg-plan-pro"]';
    const before = await style(page, proCard, "background-color");
    await page.click("#rg-plan-starter");
    assert.notEqual(await style(page, proCard, "background-color"), before);
    assert.equal(await attr(page, "#rg-plan-pro", "data-state"), "unchecked");
  },
};
