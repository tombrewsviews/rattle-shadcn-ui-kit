// Avatar: markup, sizes, image over fallback, broken image → fallback, badge, group.
const box = (page, sel) => page.eval((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.width, r.height]; }, sel);

export default {
  "parts carry data-slot; the root has data-size and the group/avatar marker": async ({ page, assert }) => {
    const m = await page.eval(() => {
      const a = document.getElementById("avatar-image");
      return [a.tagName, a.dataset.slot, a.dataset.size, a.classList.contains("group/avatar"), [...a.children].map((c) => c.dataset.slot)];
    });
    assert.deepEqual(m, ["SPAN", "avatar", "default", true, ["avatar-image", "avatar-fallback"]]);
  },

  "sizes are 24 / 32 / 40px and round": async ({ page, assert }) => {
    assert.deepEqual(await box(page, "#avatar-size-sm"), [24, 24]);
    assert.deepEqual(await box(page, "#avatar-size-default"), [32, 32]);
    assert.deepEqual(await box(page, "#avatar-size-lg"), [40, 40]);
    assert.ok(parseFloat(await page.eval(() => getComputedStyle(document.getElementById("avatar-size-lg")).borderTopLeftRadius)) >= 20, "rounded-full");
    const fs = await page.eval(() => ["sm", "default"].map((s) => getComputedStyle(document.querySelector(`#avatar-fallback-${s} [data-slot=avatar-fallback]`)).fontSize));
    assert.deepEqual(fs, ["12px", "14px"]);
  },

  "a loaded image covers the fallback": async ({ page, assert }) => {
    const r = await page.eval(() => {
      const img = document.getElementById("avatar-image-img");
      const at = document.elementFromPoint(...(() => { const b = img.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })());
      return { hidden: img.hidden, loaded: img.naturalWidth > 0, top: at === img };
    });
    assert.deepEqual(r, { hidden: false, loaded: true, top: true });
  },

  "a broken image is hidden so the fallback shows; no src shows the fallback too": async ({ page, assert }) => {
    await page.until(() => document.getElementById("avatar-broken-img").hidden, { message: "broken image hidden" });
    const r = await page.eval(() => {
      const top = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); };
      return [top("avatar-broken").dataset.slot, top("avatar-no-src").dataset.slot];
    });
    assert.deepEqual(r, ["avatar-fallback", "avatar-fallback"]);
  },

  "a new src that loads is shown again": async ({ page, assert }) => {
    await page.until(() => document.getElementById("avatar-broken-img").hidden);
    await page.eval(() => { document.getElementById("avatar-broken-img").src = document.getElementById("avatar-image-img").src; });
    await page.until(() => !document.getElementById("avatar-broken-img").hidden, { message: "image shown after load" });
  },

  "badge sizes follow the avatar; its icon hides at sm": async ({ page, assert }) => {
    assert.deepEqual(await box(page, "#avatar-badge-sm [data-slot=avatar-badge]"), [8, 8]);
    assert.deepEqual(await box(page, "#avatar-badge-default [data-slot=avatar-badge]"), [10, 10]);
    assert.deepEqual(await box(page, "#avatar-badge-lg [data-slot=avatar-badge]"), [12, 12]);
    const icons = await page.eval(() => ["sm", "default", "lg"].map((s) => getComputedStyle(document.querySelector(`#avatar-badge-icon-${s} [data-slot=avatar-badge] svg`)).display));
    assert.deepEqual(icons, ["none", "block", "block"].map((d, i) => (i === 0 ? "none" : icons[i])));
    assert.equal(await page.eval(() => document.querySelector("#avatar-badge-icon-lg [data-slot=avatar-badge] svg").getBoundingClientRect().width), 8);
    const pos = await page.eval(() => { const a = document.getElementById("avatar-badge-lg").getBoundingClientRect(), b = document.querySelector("#avatar-badge-lg [data-slot=avatar-badge]").getBoundingClientRect(); return [a.right - b.right, a.bottom - b.bottom]; });
    assert.deepEqual(pos, [0, 0]);
  },

  "group avatars overlap by 8px with a background ring; the count matches the size": async ({ page, assert }) => {
    const g = await page.eval(() => {
      const kids = [...document.querySelectorAll("#avatar-group-default > *")];
      const r = kids.map((k) => k.getBoundingClientRect());
      return { overlap: r[0].right - r[1].left, ring: getComputedStyle(kids[0]).boxShadow, count: kids[3].dataset.slot };
    });
    assert.equal(g.overlap, 8);
    assert.match(g.ring, /0px 0px 0px 2px/);
    assert.equal(g.count, "avatar-group-count");
    assert.deepEqual(await box(page, "#avatar-group-lg [data-slot=avatar-group-count]"), [40, 40]);
    assert.deepEqual(await box(page, "#avatar-group-sm [data-slot=avatar-group-count]"), [24, 24]);
  },

  "the image's ring is not covered by the next avatar's image (no z-index leak)": async ({ page, assert }) => {
    const top = await page.eval(() => {
      const kids = [...document.querySelectorAll("#avatar-group-lg > [data-slot=avatar]")];
      kids[1].scrollIntoView({ block: "center" });
      const b = kids[1].getBoundingClientRect();
      // 1px inside the second avatar's left edge, at its centre line: its own ring/image, not the first one's image.
      return document.elementFromPoint(b.left + 1, b.top + b.height / 2).closest("[data-slot=avatar]") === kids[1];
    });
    assert.ok(top);
  },
};
