// Kbd: markup, box metrics, groups, icon size, tooltip context.
export default {
  "Kbd and Group render <kbd> with their data-slot": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const g = document.getElementById("kbd-modifiers");
      return { tag: g.tagName, slot: g.dataset.slot, kids: [...g.children].map((k) => k.tagName + ":" + k.dataset.slot) };
    });
    assert.equal(m.tag, "KBD");
    assert.equal(m.slot, "kbd-group");
    assert.deepEqual(m.kids, ["KBD:kbd", "KBD:kbd", "KBD:kbd", "KBD:kbd"]);
  },

  "a key is 20px high, at least 20px wide, and ignores the pointer": async ({ page, assert }) => {
    const k = await page.eval(() => {
      const el = document.getElementById("kbd-single");
      const r = el.getBoundingClientRect();
      return { w: r.width, h: r.height, pe: getComputedStyle(el).pointerEvents, us: getComputedStyle(el).userSelect };
    });
    assert.equal(k.h, 20);
    assert.ok(k.w >= 20);
    assert.equal(k.pe, "none");
    assert.equal(k.us, "none");
  },

  "icons inside are 12px": async ({ page, assert }) => {
    assert.equal(await page.eval(() => document.querySelector("#kbd-icon svg").getBoundingClientRect().width), 12);
  },

  "inside tooltip content the key is translucent on the tooltip colour": async ({ page, assert }) => {
    const c = await page.eval(() => {
      const k = document.querySelector("#kbd-tooltip [data-slot=kbd]");
      const plain = document.getElementById("kbd-single");
      return { tip: getComputedStyle(k).backgroundColor, plain: getComputedStyle(plain).backgroundColor, color: getComputedStyle(k).color, tipColor: getComputedStyle(document.getElementById("kbd-tooltip")).color };
    });
    assert.notEqual(c.tip, c.plain);
    assert.equal(c.color, c.tipColor);
  },

  "keys in a group sit 4px apart on one line": async ({ page, assert }) => {
    const r = await page.eval(() => [...document.querySelectorAll("#kbd-modifiers > kbd")].map((k) => k.getBoundingClientRect()).map((r) => [r.left, r.right, r.top]));
    for (let i = 1; i < r.length; i++) {
      assert.near(r[i][0] - r[i - 1][1], 4, 0.5);
      assert.equal(r[i][2], r[0][2]);
    }
  },
};
