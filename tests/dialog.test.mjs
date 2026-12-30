// Dialog: native <dialog> + the shared modal controller (Castanet.modal).
import { attr, focused, isShown } from "./lib/dom.mjs";

const open = async (page, trigger, dialog) => {
  await page.click(trigger);
  await page.until((d) => document.getElementById(d).open && document.getElementById(d).dataset.state === "open", {}, dialog);
  await page.settle();
};
const closed = (page, dialog) =>
  page.until((d) => !document.getElementById(d).open, { message: `${dialog} did not close` }, dialog);

export default {
  "click opens, focuses the first field, wires ARIA": async ({ page, assert }) => {
    assert.equal(await isShown(page, "#dialog-profile"), false);
    await open(page, "#open-profile", "dialog-profile");
    assert.equal(await focused(page), "#name-1");
    assert.equal(await attr(page, "#open-profile", "aria-expanded"), "true");
    const label = await page.eval(() => {
      const d = document.getElementById("dialog-profile");
      return document.getElementById(d.getAttribute("aria-labelledby")).textContent;
    });
    assert.equal(label, "Edit profile");
    assert.ok(await attr(page, "#dialog-profile", "aria-describedby"));
  },

  "Escape plays the exit animation, closes and returns focus": async ({ page, assert }) => {
    await open(page, "#open-profile", "dialog-profile");
    await page.press("Escape");
    const mid = await page.eval(() => {
      const d = document.getElementById("dialog-profile");
      return { open: d.open, state: d.dataset.state, anims: d.getAnimations().length };
    });
    assert.equal(mid.state, "closed");
    assert.equal(mid.open, true, "still open while animating out");
    assert.ok(mid.anims > 0, "an exit animation runs");
    await closed(page, "dialog-profile");
    assert.equal(await focused(page), "#open-profile");
    assert.equal(await attr(page, "#open-profile", "aria-expanded"), "false");
  },

  "the X button and DialogClose close it": async ({ page, assert }) => {
    await open(page, "#open-profile", "dialog-profile");
    await page.click("#dialog-profile .cn-dialog-content-close");
    await closed(page, "dialog-profile");
    await open(page, "#open-profile", "dialog-profile");
    await page.click("#dialog-profile [data-castanet-close].cn-button");
    await closed(page, "dialog-profile");
    assert.equal(await focused(page), "#open-profile");
  },

  "Tab and Shift+Tab stay inside": async ({ page, assert }) => {
    await open(page, "#open-profile", "dialog-profile");
    const seen = [];
    for (let i = 0; i < 6; i++) {
      await page.press("Tab");
      seen.push(await page.eval(() => document.getElementById("dialog-profile").contains(document.activeElement)));
    }
    assert.ok(seen.every(Boolean), "focus stayed in the dialog");
    assert.equal(await focused(page), "#username-1", "wrapped around after the X button");
    await page.press("Shift+Tab");
    await page.press("Shift+Tab");
    assert.equal(await page.eval(() => document.activeElement.classList.contains("cn-dialog-content-close")), true);
  },

  "backdrop click closes, unless close_on_outside_click(false)": async ({ page, assert }) => {
    await open(page, "#open-profile", "dialog-profile");
    await page.click({ x: 8, y: 8 });
    await closed(page, "dialog-profile");
    await open(page, "#open-sticky", "dialog-sticky");
    await page.click({ x: 8, y: 8 });
    await page.settle();
    assert.equal(await isShown(page, "#dialog-sticky"), true);
    await page.press("Escape");
    await closed(page, "dialog-sticky");
  },

  "a trigger can target a dialog by id; footer close button": async ({ page, assert }) => {
    await open(page, "#open-terms", "dialog-terms");
    assert.equal(await page.eval(() => !!document.querySelector("#dialog-terms .cn-dialog-content-close")), false);
    await page.click("#dialog-terms .cn-dialog-footer [data-castanet-close]");
    await closed(page, "dialog-terms");
    assert.equal(await focused(page), "#open-terms");
  },

  "form method=dialog submits close it with the animation": async ({ page, assert }) => {
    await open(page, "#open-profile", "dialog-profile");
    await page.click('#dialog-profile button[type="submit"]');
    assert.equal(await page.eval(() => document.getElementById("dialog-profile").dataset.state), "closed");
    await closed(page, "dialog-profile");
  },

  "the page does not scroll behind an open dialog": async ({ page, assert }) => {
    await open(page, "#open-long", "dialog-long");
    assert.equal(await page.eval(() => getComputedStyle(document.documentElement).overflow), "hidden");
    const scrolls = await page.eval(() => {
      const d = document.getElementById("dialog-long");
      return d.scrollHeight > d.clientHeight;
    });
    assert.ok(scrolls, "long content scrolls inside the dialog");
  },

  "the content is themed and centred": async ({ page, assert, theme }) => {
    await open(page, "#open-profile", "dialog-profile");
    const r = await page.eval(() => {
      const b = document.getElementById("dialog-profile").getBoundingClientRect();
      return { cx: b.left + b.width / 2, cy: b.top + b.height / 2, vw: innerWidth, vh: innerHeight, bg: getComputedStyle(document.getElementById("dialog-profile")).backgroundColor };
    });
    assert.near(r.cx, r.vw / 2, 2);
    assert.near(r.cy, r.vh / 2, 2);
    assert.notEqual(r.bg, theme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)");
  },

  "data-confirm: cancel blocks the click, confirm lets it through": async ({ page, assert }) => {
    await page.eval(() => {
      window.__clicks = 0;
      document.getElementById("confirm-delete").addEventListener("click", () => window.__clicks++);
    });
    await page.click("#confirm-delete");
    await page.until(() => document.querySelector("dialog[data-castanet-confirm]")?.open);
    assert.equal(await page.eval(() => document.querySelector("dialog[data-castanet-confirm]").getAttribute("role")), "alertdialog");
    assert.equal(await page.eval(() => document.activeElement.textContent), "Cancel", "focus starts on Cancel");
    await page.press("Escape");
    await page.until(() => !document.querySelector("dialog[data-castanet-confirm]"));
    assert.equal(await page.eval(() => window.__clicks), 0);
    await page.click("#confirm-delete");
    await page.until(() => document.querySelector("dialog[data-castanet-confirm]")?.open);
    await page.settle();
    await page.click('dialog[data-castanet-confirm] [data-variant="destructive"]');
    await page.until(() => !document.querySelector("dialog[data-castanet-confirm]"));
    assert.equal(await page.eval(() => window.__clicks), 1);
  },

  "data-confirm on a link follows it after confirming": async ({ page, assert }) => {
    await page.click("#confirm-link");
    await page.until(() => document.querySelector("dialog[data-castanet-confirm]")?.open);
    assert.equal(await page.eval(() => location.hash), "");
    await page.settle();
    await page.click('dialog[data-castanet-confirm] [data-variant="default"]');
    await page.until(() => location.hash === "#confirmed");
  },

  "without JS: commandfor opens the dialog by id and the footer Close closes it": async ({ page, assert }) => {
    const url = await page.eval(() => location.href);
    await page.send("Emulation.setScriptExecutionDisabled", { value: true });
    await page.goto(url);
    assert.equal(await page.eval(() => typeof window.Castanet), "undefined", "no script ran");
    await page.click("#open-terms");
    await page.until(() => document.getElementById("dialog-terms").open, { message: "commandfor did not open it" });
    await page.click("#dialog-terms .cn-dialog-footer [data-castanet-close]");
    await page.until(() => !document.getElementById("dialog-terms").open, { message: "Close did not close it" });
    await page.send("Emulation.setScriptExecutionDisabled", { value: false });
  },

  "with JS the invoker command doesn't double up: Close plays the exit animation": async ({ page, assert }) => {
    await open(page, "#open-terms", "dialog-terms");
    await page.click("#dialog-terms .cn-dialog-footer [data-castanet-close]");
    assert.equal(await page.eval(() => { const d = document.getElementById("dialog-terms"); return [d.open, d.dataset.state].join(); }), "true,closed", "still open while the exit animation runs");
    await closed(page, "dialog-terms");
    assert.equal(await focused(page), "#open-terms");
  },

  "prefers-reduced-motion: open and close are near-instant": async ({ page, assert }) => {
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    try {
      await open(page, "#open-terms", "dialog-terms");
      const d = await page.eval(() => getComputedStyle(document.getElementById("dialog-terms")).animationDuration);
      assert.ok(parseFloat(d) < 0.001, `animation-duration ${d}`);
      await page.press("Escape");
      await closed(page, "dialog-terms");
    } finally {
      await page.send("Emulation.setEmulatedMedia", { features: [] });
    }
  },
};
