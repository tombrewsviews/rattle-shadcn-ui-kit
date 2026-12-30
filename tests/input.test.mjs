// Input: size, focus ring, invalid and disabled styles.
import { style } from "./lib/dom.mjs";

export default {
  "is 36px tall, full width, rounded-md": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const i = document.querySelector('[data-demo="default"] input');
      const cs = getComputedStyle(i);
      return { h: i.getBoundingClientRect().height, w: i.getBoundingClientRect().width, pw: i.parentElement.getBoundingClientRect().width, radius: cs.borderTopLeftRadius };
    });
    assert.equal(r.h, 36);
    assert.equal(r.w, r.pw);
    assert.equal(r.radius, "8px");
  },

  "keyboard focus shows the ring": async ({ page, assert }) => {
    await page.click('[data-demo="default"] input');
    await page.settle(); // transition-all / transition-[color,box-shadow]
    const shadow = await page.eval(() => getComputedStyle(document.activeElement).boxShadow);
    assert.match(shadow, /3px/);
  },

  "aria-invalid gets the destructive border": async ({ page, assert }) => {
    const [border, destructive] = await page.eval(() => {
      const i = document.querySelector('[data-demo="invalid"] input');
      const probe = document.createElement("div");
      probe.style.color = "var(--destructive)";
      document.body.append(probe);
      return [getComputedStyle(i).borderTopColor, getComputedStyle(probe).color];
    });
    assert.equal(border, destructive);
  },

  "disabled is dimmed": async ({ page, assert }) => {
    assert.equal(await style(page, '[data-demo="disabled"] input', "opacity"), "0.5");
  },

  "typing works": async ({ page, assert }) => {
    await page.click('[data-demo="default"] input');
    await page.type("me@x.io");
    assert.equal(await page.eval(() => document.activeElement.value), "me@x.io");
  },
};
