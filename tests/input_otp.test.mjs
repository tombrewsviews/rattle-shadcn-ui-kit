// Input OTP: slots mirror the hidden input; active slot ring and fake caret; typing, pattern,
// backspace, arrows, paste, events, disabled.
import { attr, style } from "./lib/dom.mjs";

const slots = (page, id) =>
  page.eval((id) => {
    const box = document.getElementById(id).closest("[data-input-otp-container]");
    return [...box.querySelectorAll('[data-slot="input-otp-slot"]')].map((s) => (s.dataset.active === "true" ? `[${s.textContent || (s.querySelector(".cn-input-otp-caret") ? "|" : "")}]` : s.textContent || "_")).join("");
  }, id);
const focus = (page, id) => page.eval((id) => document.getElementById(id).focus(), id);

export default {
  "markup: container, groups, 36px slots, separator, transparent input over the slots": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const i = document.getElementById("otp-default");
      const box = i.closest("[data-input-otp-container]");
      const s = box.querySelector('[data-slot="input-otp-slot"]').getBoundingClientRect();
      const ir = i.getBoundingClientRect();
      const br = box.getBoundingClientRect();
      return {
        slot: i.dataset.slot,
        attrs: ["autocomplete", "inputmode", "maxlength"].map((a) => i.getAttribute(a)),
        groups: box.querySelectorAll('[data-slot="input-otp-group"]').length,
        sep: box.querySelector('[data-slot="input-otp-separator"]').getAttribute("role"),
        size: [s.width, s.height],
        color: getComputedStyle(i).color,
        covers: Math.abs(ir.width - br.width) < 1 && Math.abs(ir.height - br.height) < 1,
      };
    });
    assert.equal(r.slot, "input-otp");
    assert.deepEqual(r.attrs, ["one-time-code", "numeric", "6"]);
    assert.equal(r.groups, 2);
    assert.equal(r.sep, "separator");
    assert.deepEqual(r.size, [36, 36]);
    assert.equal(r.color, "rgba(0, 0, 0, 0)");
    assert.ok(r.covers);
  },

  "first and last slots of a group are rounded and bordered on the outside": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const ss = [...document.querySelectorAll('[data-demo="default"] [data-slot="input-otp-group"]:first-child [data-slot="input-otp-slot"]')];
      return ss.map((s) => [getComputedStyle(s).borderLeftWidth, getComputedStyle(s).borderTopLeftRadius, getComputedStyle(s).borderTopRightRadius]);
    });
    assert.deepEqual(r, [["1px", "8px", "0px"], ["0px", "0px", "0px"], ["0px", "0px", "8px"]]);
  },

  "focus activates the first empty slot with a fake caret; typing fills slots": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      const i = document.getElementById("otp-default");
      i.addEventListener("castanet:value-change", (e) => window.__ev.push("change:" + e.detail.value));
      i.addEventListener("castanet:complete", (e) => window.__ev.push("complete:" + e.detail.value));
    });
    assert.equal(await slots(page, "otp-default"), "______");
    await page.click('[data-demo="default"] [data-slot="input-otp-slot"]');
    assert.equal(await slots(page, "otp-default"), "[|]_____");
    await page.settle();
    assert.match(await style(page, '[data-demo="default"] [data-active="true"]', "box-shadow"), /3px/);
    await page.type("123");
    assert.equal(await slots(page, "otp-default"), "123[|]__");
    await page.type("456");
    assert.equal(await slots(page, "otp-default"), "12345[6]", "full: the last character is selected");
    await page.type("7");
    assert.equal(await page.eval(() => document.getElementById("otp-default").value), "123457", "typing overwrites the last");
    const ev = await page.eval(() => window.__ev);
    assert.equal(ev.filter((e) => e.startsWith("complete")).length, 2);
    assert.equal(ev[0], "change:1");
  },

  "Backspace deletes; ArrowLeft moves back and the next key overwrites": async ({ page, assert }) => {
    await focus(page, "otp-value");
    assert.equal(await slots(page, "otp-value"), "123[|]__");
    await page.press("Backspace");
    assert.equal(await slots(page, "otp-value"), "12[|]___");
    await page.press("ArrowLeft");
    assert.equal(await slots(page, "otp-value"), "1[2]____");
    await page.press("ArrowLeft");
    assert.equal(await slots(page, "otp-value"), "[1]2____");
    await page.type("9");
    assert.equal(await page.eval(() => document.getElementById("otp-value").value), "92");
    assert.equal(await slots(page, "otp-value"), "9[2]____");
  },

  "pattern rejects characters that don't match": async ({ page, assert }) => {
    await focus(page, "otp-digits");
    await page.type("1a2");
    assert.equal(await page.eval(() => document.getElementById("otp-digits").value), "12");
    await focus(page, "otp-chars");
    await page.type("aB3-x");
    assert.equal(await page.eval(() => document.getElementById("otp-chars").value), "aB3x");
  },

  "paste fills several slots, truncated to maxlength": async ({ page, assert }) => {
    await focus(page, "otp-default");
    await page.send("Input.insertText", { text: "98765432" });
    assert.equal(await page.eval(() => document.getElementById("otp-default").value), "987654");
    assert.equal(await slots(page, "otp-default"), "98765[4]");
  },

  "blur clears the active slot; initial value renders; invalid and disabled": async ({ page, assert }) => {
    assert.equal(await slots(page, "otp-value"), "123___");
    await focus(page, "otp-value");
    await page.eval(() => document.activeElement.blur());
    assert.equal(await slots(page, "otp-value"), "123___");
    assert.equal(await slots(page, "otp-disabled"), "123456");
    assert.equal(await page.eval(() => getComputedStyle(document.getElementById("otp-disabled").closest("[data-input-otp-container]")).opacity), "0.5");
    assert.equal(await attr(page, '[data-demo="invalid"] [data-slot="input-otp-slot"]', "aria-invalid"), "true");
    const [b, d] = await page.eval(() => {
      const p = document.createElement("div");
      p.style.color = "var(--destructive)";
      document.body.append(p);
      return [getComputedStyle(document.querySelector('[data-demo="invalid"] [data-slot="input-otp-slot"]')).borderTopColor, getComputedStyle(p).color];
    });
    assert.equal(b, d);
  },

  "submits in a form": async ({ page, assert }) => {
    await focus(page, "otp-pin");
    await page.type("424242");
    assert.equal(await page.eval(() => new FormData(document.getElementById("otp-form")).get("pin")), "424242");
  },
};
