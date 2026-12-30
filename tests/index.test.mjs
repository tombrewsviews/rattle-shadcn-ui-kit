// Core behaviour, on the overview page: theme toggle, storage key, system fallback, shared helpers.
export default {
  "the theme toggle flips .dark and stores the choice under data-castanet-theme-key": async ({ page, assert }) => {
    await page.eval(() => { localStorage.clear(); document.documentElement.classList.remove("dark", "light"); });
    const before = await page.eval(() => Castanet.theme.resolved());
    await page.click("[data-castanet-theme-toggle]");
    const after = await page.eval(() => ({
      resolved: Castanet.theme.resolved(),
      stored: localStorage.getItem("castanet-demo.theme"),
      pressed: document.querySelector("[data-castanet-theme-toggle]").getAttribute("aria-pressed"),
    }));
    assert.notEqual(after.resolved, before);
    assert.equal(after.stored, after.resolved);
    assert.equal(after.pressed, after.resolved === "dark" ? "true" : "false");
    await page.eval(() => location.reload());
    await page.waitFor("Page.loadEventFired");
    assert.equal(await page.eval(() => Castanet.theme.resolved()), after.resolved, "persists across loads");
    await page.eval(() => localStorage.clear());
  },

  "with no class and no stored choice, the page follows prefers-color-scheme": async ({ page, assert }) => {
    await page.eval(() => { localStorage.clear(); document.documentElement.classList.remove("dark", "light"); });
    for (const scheme of ["dark", "light"]) {
      await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
      const r = await page.eval(() => {
        const probe = document.createElement("div");
        probe.style.cssText = "color: var(--background)";
        document.body.append(probe);
        const c = getComputedStyle(probe).color;
        probe.remove();
        return { scheme: getComputedStyle(document.documentElement).colorScheme, background: c, resolved: Castanet.theme.resolved() };
      });
      assert.equal(r.scheme, scheme);
      assert.equal(r.resolved, scheme);
      assert.equal(r.background, scheme === "dark" ? "oklch(0.145 0 0)" : "oklch(1 0 0)");
    }
  },

  "Castanet.theme.set('system') removes both classes": async ({ page, assert }) => {
    await page.eval(() => Castanet.theme.set("dark"));
    assert.equal(await page.eval(() => document.documentElement.className), "dark");
    await page.eval(() => Castanet.theme.set("system"));
    assert.equal(await page.eval(() => document.documentElement.className), "");
    assert.equal(await page.eval(() => localStorage.getItem("castanet-demo.theme")), null);
  },

  "every page is linked from the overview": async ({ page, assert }) => {
    const n = await page.eval(() => document.querySelectorAll(".demo-tile").length);
    assert.equal(n, 60);
  },

  "Castanet.safeUrl blocks javascript:, vbscript: and data: as safe_url does": async ({ page, assert }) => {
    const r = await page.eval(() =>
      ["https://example.com/a?b=c", "/x/y:z", "mailto:a@b.c", "javascript:alert(1)", " JaVa\tScRiPt:alert(1)", "data:text/html,x", "vbscript:x"].map((u) => Castanet.safeUrl(u))
    );
    assert.deepEqual(r, ["https://example.com/a?b=c", "/x/y:z", "mailto:a@b.c", "#", "#", "#", "#"]);
  },

  "Castanet exposes the shared helpers": async ({ page, assert }) => {
    const r = await page.eval(() => ["menuTree", "syncChecked", "safeUrl", "position", "setState"].map((k) => typeof Castanet[k]).concat([typeof Castanet.floating.show, typeof Castanet.floating.hide, typeof Castanet.floating.follow, typeof Castanet.popover.close]));
    assert.ok(r.every((t) => t === "function"), JSON.stringify(r));
  },
};
