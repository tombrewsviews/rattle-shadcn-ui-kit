// Item: markup, variants, sizes, media variants, links (asChild), group/separator, header/footer.
export default {
  "an item is a div with data-variant/data-size; .href renders a link": async ({ page, assert }) => {
    const m = await page.eval(() => ["item-basic", "item-link"].map((id) => { const e = document.getElementById(id); return [e.tagName, e.dataset.variant, e.dataset.size, e.getAttribute("href")]; }));
    assert.deepEqual(m, [["DIV", "outline", "default", null], ["A", "outline", "sm", "#demo"]]);
  },

  "sizes: p-4/gap-4 and px-4 py-3/gap-2.5": async ({ page, assert }) => {
    const s = await page.eval(() => ["default", "sm"].map((k) => { const cs = getComputedStyle(document.getElementById("item-size-" + k)); return [cs.paddingTop, cs.paddingLeft, cs.columnGap]; }));
    assert.deepEqual(s, [["16px", "16px", "16px"], ["12px", "16px", "10px"]]);
  },

  "variants: default transparent, outline bordered, muted tinted": async ({ page, assert }) => {
    const v = await page.eval(() => [...document.querySelectorAll('[data-demo="variant"] [data-slot=item]')].map((e) => { const cs = getComputedStyle(e); return [e.dataset.variant, cs.backgroundColor, cs.borderTopColor]; }));
    assert.deepEqual(v.map((x) => x[0]), ["default", "outline", "muted"]);
    assert.equal(v[0][1], "rgba(0, 0, 0, 0)");
    assert.notEqual(v[1][2], v[0][2]);
    assert.notEqual(v[2][1], "rgba(0, 0, 0, 0)");
  },

  "media: icon 32px with a 16px icon, image 40px; media aligns to the top when there is a description": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const icon = document.querySelector("#item-media-icon [data-slot=item-media]"), img = document.querySelector("#item-media-image [data-slot=item-media]");
      return { icon: icon.getBoundingClientRect().width, svg: icon.querySelector("svg").getBoundingClientRect().width, img: img.getBoundingClientRect().width, imgFill: img.querySelector("img").getBoundingClientRect().width, self: /start/.test(getComputedStyle(icon).alignSelf) };
    });
    assert.deepEqual(m, { icon: 32, svg: 16, img: 40, imgFill: 40, self: true });
  },

  "a second content column does not grow": async ({ page, assert }) => {
    const g = await page.eval(() => [...document.querySelectorAll("#item-media-image > [data-slot=item-content]")].map((c) => getComputedStyle(c).flexGrow));
    assert.deepEqual(g, ["1", "0"]);
  },

  "a link item gets the hover background and a focus ring": async ({ page, assert }) => {
    const before = await page.eval(() => getComputedStyle(document.getElementById("item-link-plain")).backgroundColor);
    await page.hover("#item-link-plain");
    await page.settle();
    assert.notEqual(await page.eval(() => getComputedStyle(document.getElementById("item-link-plain")).backgroundColor), before);
    await page.eval(() => document.getElementById("item-link-plain").focus());
    await page.press("Tab");
    await page.press("Shift+Tab");
    await page.settle();
    const f = await page.eval(() => ({ id: document.activeElement.id, shadow: getComputedStyle(document.activeElement).boxShadow }));
    assert.equal(f.id, "item-link-plain");
    assert.match(f.shadow, /0px 0px 0px 3px/);
  },

  "focus-visible border beats the outline variant's border (as in shadcn)": async ({ page, assert }) => {
    const before = await page.eval(() => getComputedStyle(document.getElementById("item-link")).borderTopColor);
    await page.eval(() => document.getElementById("item-link").focus());
    await page.press("Tab");
    await page.press("Shift+Tab");
    await page.settle();
    assert.notEqual(await page.eval(() => getComputedStyle(document.getElementById("item-link")).borderTopColor), before);
  },

  "group is role=list with 1px decorative separators between items": async ({ page, assert }) => {
    const g = await page.eval(() => {
      const el = document.getElementById("item-group");
      return { role: el.getAttribute("role"), kids: [...el.children].map((c) => c.dataset.slot), sep: [...el.querySelectorAll("[data-slot=item-separator]")].map((s) => [s.getAttribute("role"), s.getBoundingClientRect().height, getComputedStyle(s).marginTop]) };
    });
    assert.equal(g.role, "list");
    assert.deepEqual(g.kids, ["item", "item-separator", "item", "item-separator", "item"]);
    assert.deepEqual(g.sep, [["none", 1, "0px"], ["none", 1, "0px"]]);
  },

  "header and footer span the full row": async ({ page, assert }) => {
    const w = await page.eval(() => {
      const it = document.getElementById("item-header-footer"), cs = getComputedStyle(it);
      const inner = it.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
      return [inner, it.querySelector("[data-slot=item-header]").getBoundingClientRect().width, it.querySelector("[data-slot=item-footer]").getBoundingClientRect().width];
    });
    assert.near(w[1], w[0], 0.5);
    assert.near(w[2], w[0], 0.5);
  },
};
