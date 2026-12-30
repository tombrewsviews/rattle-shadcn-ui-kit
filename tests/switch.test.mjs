// Switch: native role=switch checkbox, sizes, thumb position, keyboard (Space, Enter), label.
import { attr, axName, style } from "./lib/dom.mjs";

const thumbX = (page, id) =>
  page.eval((id) => {
    return getComputedStyle(document.getElementById(id), "::before").translate;
  }, id);

export default {
  "choice cards: each switch is named by its card": async ({ page, assert }) => {
    assert.match(await axName(page, "#marketing_emails"), /^Marketing emails/);
    assert.match(await axName(page, "#security_emails"), /^Security emails/);
  },

  "markup and default size: 32x18.4, thumb 16px": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const s = document.getElementById("airplane-mode");
      const b = s.getBoundingClientRect();
      const th = getComputedStyle(s, "::before");
      return { type: s.type, role: s.getAttribute("role"), slot: s.dataset.slot, size: s.dataset.size, state: s.dataset.state, w: b.width, h: b.height, tw: th.width, th: th.height };
    });
    assert.equal(r.type, "checkbox");
    assert.equal(r.role, "switch");
    assert.equal(r.slot, "switch");
    assert.equal(r.size, "default");
    assert.equal(r.state, "unchecked");
    assert.equal(r.w, 32);
    assert.near(r.h, 18.4, 0.1);
    assert.equal(r.tw, "16px");
    assert.equal(r.th, "16px");
  },

  "sm size: 24x14, thumb 12px": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const s = document.getElementById("sw-size-sm");
      const b = s.getBoundingClientRect();
      return { w: b.width, h: b.height, tw: getComputedStyle(s, "::before").width };
    });
    assert.deepEqual(r, { w: 24, h: 14, tw: "12px" });
  },

  "click toggles: thumb slides to calc(100% - 2px), data-state and event follow": async ({ page, assert }) => {
    await page.eval(() => {
      window.__ev = [];
      document.addEventListener("castanet:checked-change", (e) => window.__ev.push(e.detail.checked));
    });
    assert.match(await thumbX(page, "airplane-mode"), /^(none|0px)/);
    await page.click("#airplane-mode");
    await page.settle();
    assert.equal(await attr(page, "#airplane-mode", "data-state"), "checked");
    assert.match(await thumbX(page, "airplane-mode"), /calc\(100% - 2px\)/);
    assert.deepEqual(await page.eval(() => window.__ev), [true]);
  },

  "checked: primary track; unchecked: input track": async ({ page, assert }) => {
    const [primary, input] = await page.eval(() =>
      ["--primary", "--input"].map((v) => {
        const p = document.createElement("div");
        p.style.backgroundColor = `var(${v})`;
        document.body.append(p);
        return getComputedStyle(p).backgroundColor;
      })
    );
    assert.equal(await style(page, "#sw-checked", "background-color"), primary);
    const off = await style(page, "#airplane-mode", "background-color");
    assert.ok(off !== primary, "unchecked differs from primary");
    if (!(await page.eval(() => document.documentElement.classList.contains("dark")))) assert.equal(off, input);
  },

  "keyboard: Space and Enter toggle; focus ring": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("airplane-mode").focus());
    await page.press(" ");
    assert.equal(await attr(page, "#airplane-mode", "data-state"), "checked");
    await page.press("Enter");
    assert.equal(await attr(page, "#airplane-mode", "data-state"), "unchecked");
    await page.settle();
    assert.match(await style(page, "#airplane-mode", "box-shadow"), /3px/);
  },

  "label click toggles; disabled does not toggle": async ({ page, assert }) => {
    await page.click('label[for="airplane-mode"]');
    assert.equal(await page.eval(() => document.getElementById("airplane-mode").checked), true);
    await page.click("#sw-disabled");
    assert.equal(await attr(page, "#sw-disabled", "data-state"), "unchecked");
    assert.equal(await style(page, "#sw-disabled", "opacity"), "0.5");
  },

  "form: choice card highlights and the value submits": async ({ page, assert }) => {
    await page.click("#marketing_emails");
    const r = await page.eval(() => ({
      on: new FormData(document.getElementById("sw-form")).get("marketing_emails"),
      state: document.getElementById("marketing_emails").dataset.state,
    }));
    assert.deepEqual(r, { on: "on", state: "checked" });
  },
};
