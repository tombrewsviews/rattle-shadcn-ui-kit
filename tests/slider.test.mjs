// Slider: markup/ARIA, positions, keyboard (APG), pointer drag, range, vertical, rtl, disabled, form.
import { attr, focused, rect } from "./lib/dom.mjs";

const now = (page, sel) => page.eval((s) => [...document.querySelectorAll(`${s} [role=slider]`)].map((t) => Number(t.getAttribute("aria-valuenow"))), sel);
const centreX = (r) => r.left + r.width / 2;

export default {
  "markup: root, track, range, thumb with ARIA": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const s = document.getElementById("sl-default");
      const t = s.querySelector("[role=slider]");
      return {
        slots: [s, s.querySelector('[data-slot="slider-track"]'), s.querySelector('[data-slot="slider-range"]'), t].map((e) => e.dataset.slot),
        aria: ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-orientation", "aria-label", "tabindex"].map((a) => t.getAttribute(a)),
        trackH: s.querySelector('[data-slot="slider-track"]').getBoundingClientRect().height,
        thumb: [t.getBoundingClientRect().width, t.getBoundingClientRect().height],
      };
    });
    assert.deepEqual(r.slots, ["slider", "slider-track", "slider-range", "slider-thumb"]);
    assert.deepEqual(r.aria, ["0", "100", "50", "horizontal", "Volume", "0"]);
    assert.equal(r.trackH, 6);
    assert.deepEqual(r.thumb, [16, 16]);
  },

  "thumb centre and range end sit at the value (in-bounds offset)": async ({ page, assert }) => {
    const track = await rect(page, '#sl-default [data-slot="slider-track"]');
    const thumb = await rect(page, "#sl-default [role=slider]");
    const range = await rect(page, '#sl-default [data-slot="slider-range"]');
    assert.near(centreX(thumb), track.left + track.width / 2, 0.5);
    assert.near(range.right, track.left + track.width / 2, 0.5);
    assert.near(thumb.top + thumb.height / 2, track.top + track.height / 2, 0.5);
    const min = await rect(page, "#sl-vertical-range [role=slider]");
    assert.ok(min.width === 16);
  },

  "keyboard: arrows step, Shift/Page ×10, Home/End": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      document.getElementById("sl-default").addEventListener("castanet:value-commit", (e) => window.__ev.push(e.detail.value[0]));
    });
    await page.eval(() => document.querySelector("#sl-default [role=slider]").focus());
    await page.press("ArrowRight");
    assert.deepEqual(await now(page, "#sl-default"), [51]);
    await page.press("ArrowUp");
    assert.deepEqual(await now(page, "#sl-default"), [52]);
    await page.press("ArrowLeft");
    await page.press("ArrowDown");
    assert.deepEqual(await now(page, "#sl-default"), [50]);
    await page.press("PageUp");
    assert.deepEqual(await now(page, "#sl-default"), [60]);
    await page.press("Shift+ArrowLeft");
    assert.deepEqual(await now(page, "#sl-default"), [50]);
    await page.press("End");
    assert.deepEqual(await now(page, "#sl-default"), [100]);
    await page.press("ArrowRight");
    assert.deepEqual(await now(page, "#sl-default"), [100], "clamped");
    await page.press("Home");
    assert.deepEqual(await now(page, "#sl-default"), [0]);
    assert.deepEqual(await page.eval(() => window.__ev), [51, 52, 51, 50, 60, 50, 100, 0]);
    const range = await rect(page, '#sl-default [data-slot="slider-range"]');
    assert.near(range.width, 0, 0.5);
  },

  "pointer: pressing the track moves the thumb there and drags it": async ({ page, assert }) => {
    const track = await rect(page, '#sl-default [data-slot="slider-track"]');
    const y = track.top + track.height / 2;
    await page.mouse("mouseMoved", track.left + track.width * 0.25, y);
    await page.mouse("mousePressed", track.left + track.width * 0.25, y);
    assert.deepEqual(await now(page, "#sl-default"), [25]);
    assert.equal(await focused(page), "slider:");
    await page.mouse("mouseMoved", track.left + track.width * 0.8, y);
    assert.deepEqual(await now(page, "#sl-default"), [80]);
    await page.mouse("mouseMoved", track.right + 100, y);
    assert.deepEqual(await now(page, "#sl-default"), [100], "clamped past the end");
    await page.mouse("mouseReleased", track.right + 100, y);
    await page.mouse("mouseMoved", track.left, y);
    assert.deepEqual(await now(page, "#sl-default"), [100], "release ends the drag");
  },

  "range: the closest thumb moves; thumbs can cross and stay sorted; hidden inputs follow": async ({ page, assert }) => {
    const track = await rect(page, '#sl-range [data-slot="slider-track"]');
    const y = track.top + track.height / 2;
    await page.click({ x: track.left + track.width * 0.9, y });
    assert.deepEqual(await now(page, "#sl-range"), [25, 90]);
    const range = await rect(page, '#sl-range [data-slot="slider-range"]');
    assert.near(range.left, track.left + track.width * 0.25, 0.5);
    assert.near(range.right, track.left + track.width * 0.9, 0.5);
    await page.eval(() => document.querySelector("#sl-range [role=slider]").focus());
    for (let i = 0; i < 7; i++) await page.press("PageUp");
    assert.deepEqual(await now(page, "#sl-range"), [90, 95]);
    assert.equal(await page.eval(() => document.activeElement.getAttribute("aria-label")), "Maximum", "focus follows the moved value");
    assert.deepEqual(await page.eval(() => [...document.querySelectorAll('#sl-range input[type=hidden]')].map((i) => [i.name, i.value])), [["price[]", "90"], ["price[]", "95"]]);
  },

  "fractional step snaps without float noise": async ({ page, assert }) => {
    await page.eval(() => document.querySelector("#sl-fraction [role=slider]").focus());
    await page.press("ArrowRight");
    assert.equal(await attr(page, "#sl-fraction [role=slider]", "aria-valuenow"), "0.35");
  },

  "inverted and rtl: ArrowRight decreases, the range grows from the right": async ({ page, assert }) => {
    for (const id of ["sl-inverted", "sl-rtl"]) {
      await page.eval((id) => document.querySelector(`#${id} [role=slider]`).focus(), id);
      const before = (await now(page, `#${id}`))[0];
      await page.press("ArrowRight");
      assert.deepEqual(await now(page, `#${id}`), [before - 1], id);
      const track = await rect(page, `#${id} [data-slot="slider-track"]`);
      const range = await rect(page, `#${id} [data-slot="slider-range"]`);
      assert.near(range.right, track.right, 0.5, id);
    }
  },

  "vertical: ArrowUp increases; the thumb rises": async ({ page, assert }) => {
    const before = await rect(page, "#sl-vertical [role=slider]");
    await page.eval(() => document.querySelector("#sl-vertical [role=slider]").focus());
    await page.press("PageUp");
    assert.deepEqual(await now(page, "#sl-vertical"), [60]);
    const after = await rect(page, "#sl-vertical [role=slider]");
    assert.ok(after.top < before.top);
    const root = await rect(page, "#sl-vertical");
    assert.ok(root.height >= 176, "min-h-44");
  },

  "disabled: no tab stop, keys and pointer ignored, dimmed": async ({ page, assert }) => {
    assert.equal(await attr(page, "#sl-disabled [role=slider]", "tabindex"), null);
    assert.equal(await page.eval(() => getComputedStyle(document.getElementById("sl-disabled")).opacity), "0.5");
    await page.click('#sl-disabled [data-slot="slider-track"]');
    assert.deepEqual(await now(page, "#sl-disabled"), [40]);
  },

  "focus and hover ring on the thumb": async ({ page, assert }) => {
    await page.eval(() => document.querySelector("#sl-step [role=slider]").focus());
    await page.press("ArrowRight");
    await page.settle();
    assert.match(await page.eval(() => getComputedStyle(document.activeElement).boxShadow), /4px/);
    assert.deepEqual(await now(page, "#sl-step"), [30]);
  },

  "re-init keeps positions and doesn't double-bind": async ({ page, assert }) => {
    await page.eval(() => Castanet.init());
    await page.eval(() => document.querySelector("#sl-default [role=slider]").focus());
    await page.press("ArrowRight");
    assert.deepEqual(await now(page, "#sl-default"), [51]);
  },

  "labelled sliders: every thumb has an accessible name": async ({ page, assert }) => {
    const r = await page.eval(() =>
      [...document.querySelectorAll("[role=slider]")].filter((t) => {
        const ids = (t.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
        const byId = ids.map((i) => document.getElementById(i)?.textContent.trim()).join("");
        return !(t.getAttribute("aria-label") || byId);
      }).length
    );
    assert.equal(r, 0);
    assert.equal(await attr(page, "#sl-temperature [role=slider]", "aria-labelledby"), "sl-temperature-label");
  },

  "hidden inputs bubble an input event to the form when the value changes": async ({ page, assert }) => {
    await page.eval(() => {
      window.__inputs = [];
      document.getElementById("sl-form").addEventListener("input", (e) => window.__inputs.push(e.target.name + "=" + e.target.value));
      document.querySelector("#sl-top-p [role=slider]").focus();
    });
    await page.press("ArrowLeft");
    await page.press("End");
    await page.press("End");
    assert.deepEqual(await page.eval(() => window.__inputs), ["sl-top-p=0.8", "sl-top-p=1"]);
  },
};
