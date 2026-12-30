// Sonner: toaster markup, flash toasts, triggers, stacking/expanding, timers, buttons and events,
// keyboard (Alt+T, Tab, Esc), swipe to dismiss, promise and update-by-id.
import { attr, focused, rect } from "./lib/dom.mjs";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const live = (page) => page.eval(() => document.querySelectorAll('[data-sonner-toast][data-removed="false"]').length);
async function clearFlash(page) {
  await page.eval(() => Castanet.toast.dismiss());
  await page.until(() => !document.querySelector("[data-sonner-toast]"), { message: "toasts not removed" });
}
async function mounted(page, n) {
  await page.until((k) => document.querySelectorAll('[data-sonner-toast][data-mounted="true"][data-removed="false"]').length === k, { message: `expected ${n} mounted toasts` }, n);
  await wait(450); // the 400ms enter transition
}
const front = '[data-sonner-toast][data-front="true"][data-removed="false"]';

export default {
  "toaster markup: live region, list attributes, icon templates": async ({ page, assert }) => {
    const s = await page.eval(() => {
      const sec = document.querySelector("[data-castanet-toaster]");
      const ol = sec.querySelector("[data-sonner-toaster]");
      return {
        label: sec.getAttribute("aria-label"),
        live: sec.getAttribute("aria-live"),
        relevant: sec.getAttribute("aria-relevant"),
        cls: ol.className,
        y: ol.dataset.yPosition,
        x: ol.dataset.xPosition,
        width: ol.style.getPropertyValue("--width"),
        icons: [...sec.querySelectorAll("template[data-sonner-icon]")].map((t) => t.dataset.sonnerIcon),
        theme: ol.dataset.sonnerTheme,
      };
    });
    assert.equal(s.label, "Notifications alt+T");
    assert.equal(s.live, "polite");
    assert.equal(s.relevant, "additions text");
    assert.equal(s.cls, "cn-toaster toaster group");
    assert.equal(s.y, "bottom");
    assert.equal(s.x, "right");
    assert.equal(s.width, "356px");
    assert.deepEqual(s.icons, ["success", "info", "warning", "error", "loading", "close"]);
    assert.ok(s.theme === "light" || s.theme === "dark");
  },

  "a server-rendered flash toast is shown on load (and only once after re-init)": async ({ page, assert, theme }) => {
    await mounted(page, 1);
    const t = await page.eval(() => {
      const li = document.querySelector("[data-sonner-toast]");
      return {
        type: li.dataset.type,
        title: li.querySelector("[data-title]").textContent,
        desc: li.querySelector("[data-description]").textContent,
        close: !!li.querySelector("[data-close-button][aria-label='Close toast']"),
        icon: !!li.querySelector("[data-icon] svg.lucide-circle-check"),
        templates: document.querySelectorAll("template[data-castanet-flash]").length,
      };
    });
    assert.deepEqual(t, { type: "success", title: "Welcome back", desc: "This toast was rendered by the server (a flash message).", close: true, icon: true, templates: 0 });
    assert.equal(await page.eval(() => document.documentElement.classList.contains("dark") ? "dark" : "light"), theme);
    assert.equal(await attr(page, "[data-sonner-toaster]", "data-sonner-theme"), theme);
    await page.eval(() => Castanet.init(document));
    await wait(100);
    assert.equal(await live(page), 1);
  },

  "trigger: shows the toast bottom-right, 24px from the edges, with shadcn's colours": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-demo");
    await mounted(page, 1);
    const t = await page.eval(() => {
      const li = document.querySelector("[data-sonner-toast]");
      const r = li.getBoundingClientRect();
      const cs = getComputedStyle(li);
      const probe = document.createElement("div");
      probe.style.background = "var(--popover)";
      probe.style.borderColor = "var(--border)";
      document.body.appendChild(probe);
      const want = getComputedStyle(probe);
      const out = {
        right: innerWidth - r.right,
        bottom: innerHeight - r.bottom,
        width: r.width,
        bg: cs.backgroundColor === want.backgroundColor,
        border: cs.borderTopColor === want.borderTopColor,
        title: li.querySelector("[data-title]").textContent,
        desc: li.querySelector("[data-description]").textContent,
        action: li.querySelector("[data-button][data-action]").textContent,
        tab: li.getAttribute("tabindex"),
      };
      probe.remove();
      return out;
    });
    assert.near(t.right, 24, 1.5, "right offset (the page has no scrollbar width issues)");
    assert.near(t.bottom, 24, 1);
    assert.equal(t.width, 356);
    assert.ok(t.bg, "background is var(--popover)");
    assert.ok(t.border, "border is var(--border)");
    assert.equal(t.title, "Event has been created");
    assert.equal(t.desc, "Sunday, December 03, 2023 at 9:00 AM");
    assert.equal(t.action, "Undo");
    assert.equal(t.tab, "0");
  },

  "types: icon per type, loading spins, default has none": async ({ page, assert }) => {
    await clearFlash(page);
    for (const id of ["#toast-default", "#toast-success", "#toast-info", "#toast-warning", "#toast-error", "#toast-loading"]) await page.click(id);
    await mounted(page, 6);
    const icons = await page.eval(() =>
      Object.fromEntries([...document.querySelectorAll("[data-sonner-toast]")].map((li) => [li.dataset.type, li.querySelector("[data-icon] svg")?.getAttribute("class") || null]))
    );
    assert.equal(icons.default, null);
    assert.match(icons.success, /lucide-circle-check/);
    assert.match(icons.info, /lucide-info/);
    assert.match(icons.warning, /lucide-triangle-alert/);
    assert.match(icons.error, /lucide-octagon-x/);
    assert.match(icons.loading, /lucide-loader-circle/);
    const spin = await page.eval(() => getComputedStyle(document.querySelector('[data-type="loading"] [data-icon] svg')).animationName);
    assert.notEqual(spin, "none");
    const size = await page.eval(() => getComputedStyle(document.querySelector('[data-type="success"] [data-icon] svg')).width);
    assert.equal(size, "16px");
  },

  "stacking: newest in front, three visible, older ones scaled behind; hover expands": async ({ page, assert }) => {
    await clearFlash(page);
    for (const id of ["#toast-default", "#toast-success", "#toast-info", "#toast-error"]) {
      await page.click(id);
      await wait(60);
    }
    await page.mouse("mouseMoved", 5, 5);
    await mounted(page, 4);
    const s = await page.eval(() =>
      [...document.querySelectorAll("[data-sonner-toast]")].map((li) => ({ type: li.dataset.type, front: li.dataset.front, visible: li.dataset.visible, expanded: li.dataset.expanded, h: li.getBoundingClientRect().height, bottom: li.getBoundingClientRect().bottom }))
    );
    assert.deepEqual(s.map((t) => t.type), ["error", "info", "success", "default"], "newest first in the DOM");
    assert.deepEqual(s.map((t) => t.front), ["true", "false", "false", "false"]);
    assert.deepEqual(s.map((t) => t.visible), ["true", "true", "true", "false"]);
    assert.ok(s.every((t) => t.expanded === "false"));
    assert.ok(s[1].bottom < s[0].bottom && s[1].bottom > s[0].bottom - 30, "the second peeks out above the front one");
    const scale = await page.eval(() => new DOMMatrix(getComputedStyle(document.querySelectorAll("[data-sonner-toast]")[1]).transform).a);
    assert.near(scale, 0.95, 0.01, "scaled by 0.05 per toast before it");
    // Hover the front toast: the stack expands, each toast one gap (14px) above the next.
    const f = await rect(page, front);
    await page.mouse("mouseMoved", f.left + 40, f.top + 10);
    await page.until(() => document.querySelector("[data-sonner-toast]").dataset.expanded === "true");
    await wait(450);
    const e = await page.eval(() => [...document.querySelectorAll("[data-sonner-toast]")].slice(0, 2).map((li) => { const r = li.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }));
    assert.near(e[0].top - e[1].bottom, 14, 1.5, `gap 14px when expanded (${JSON.stringify(e)})`);
    await page.mouse("mouseMoved", 5, 5);
    await page.until(() => document.querySelector("[data-sonner-toast]").dataset.expanded === "false", { message: "did not collapse on mouseleave" });
  },

  "timer: closes after its duration, paused while hovered": async ({ page, assert }) => {
    await clearFlash(page);
    await page.mouse("mouseMoved", 5, 5);
    await page.eval(() => Castanet.toast("Short", { duration: 500, id: "short" }));
    await page.until(() => document.querySelector('[data-sonner-toast][data-mounted="true"]'));
    const r = await rect(page, front);
    await page.mouse("mouseMoved", r.left + 40, r.top + 10);
    await wait(900);
    assert.equal(await live(page), 1, "paused while hovered");
    await page.mouse("mouseMoved", 5, 5);
    await page.until(() => !document.querySelector("[data-sonner-toast]"), { timeout: 2000, message: "did not close after leaving" });
  },

  "action: fires castanet:toast-action on the trigger and closes; cancelling keeps it": async ({ page, assert }) => {
    await clearFlash(page);
    await page.eval(() => {
      window.__actions = 0;
      document.getElementById("toast-demo").addEventListener("castanet:toast-action", (e) => {
        window.__actions++;
        if (window.__actions === 1) e.preventDefault();
      });
    });
    await page.click("#toast-demo");
    await mounted(page, 1);
    await page.click("[data-sonner-toast] [data-action]");
    await wait(300);
    assert.equal(await page.eval(() => window.__actions), 1);
    assert.equal(await live(page), 1, "prevented: stays");
    await page.click("[data-sonner-toast] [data-action]");
    await page.until(() => !document.querySelector("[data-sonner-toast]"), { message: "not dismissed after the action" });
    assert.equal(await page.eval(() => window.__actions), 2);
  },

  "cancel and close buttons dismiss (castanet:toast-dismiss with the reason)": async ({ page, assert }) => {
    await clearFlash(page);
    await page.eval(() => {
      window.__reasons = [];
      document.addEventListener("castanet:toast-dismiss", (e) => window.__reasons.push(e.detail.reason));
    });
    await page.click("#toast-action-cancel");
    await mounted(page, 1);
    const btns = await page.eval(() => [...document.querySelectorAll("[data-sonner-toast] [data-button]")].map((b) => b.textContent));
    assert.deepEqual(btns, ["Cancel", "Undo"]);
    await page.click("[data-sonner-toast] [data-cancel]");
    await page.until(() => !document.querySelector("[data-sonner-toast]"));
    await page.click("#toast-close");
    await mounted(page, 1);
    const x = await rect(page, "[data-sonner-toast] [data-close-button]");
    const li = await rect(page, "[data-sonner-toast]");
    assert.equal(x.width, 20);
    assert.near(x.left, li.left - 7, 1.5, "close button overlaps the top-left corner (translate -35%)");
    await page.click("[data-sonner-toast] [data-close-button]");
    await page.until(() => !document.querySelector("[data-sonner-toast]"));
    assert.deepEqual(await page.eval(() => window.__reasons), ["cancel", "close"]);
  },

  "action link renders an <a> with the escaped href": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-action-link");
    await mounted(page, 1);
    assert.equal(await page.eval(() => document.querySelector("[data-sonner-toast] a[data-action]")?.getAttribute("href")), "#release-notes");
  },

  "keyboard: Alt+T focuses and expands, Tab reaches the buttons, Esc collapses, focus returns when closed": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-success");
    await page.click("#toast-persistent");
    await mounted(page, 2);
    await page.eval(() => document.getElementById("toast-demo").focus());
    await page.press("Alt+t");
    await page.until(() => document.activeElement === document.querySelector("[data-sonner-toaster]"), { message: "Alt+T did not focus the toaster" });
    await page.until(() => document.querySelector("[data-sonner-toast]").dataset.expanded === "true", { message: "not expanded" });
    await page.press("Tab");
    assert.equal(await page.eval(() => document.activeElement.matches("[data-sonner-toast]")), true, "first Tab: the front toast");
    await page.press("Tab");
    assert.equal(await page.eval(() => document.activeElement.getAttribute("aria-label")), "Close toast");
    await page.press("Escape");
    await page.until(() => document.querySelector("[data-sonner-toast]").dataset.expanded === "false", { message: "Esc did not collapse" });
    await page.press("Enter");
    await page.until(() => document.querySelectorAll('[data-sonner-toast][data-removed="false"]').length === 1);
    assert.equal(await page.eval(() => document.activeElement.matches("[data-sonner-toast]")), true, "focus moves to the next toast");
    await page.eval(() => Castanet.toast.dismiss());
    await page.until(() => !document.querySelector("[data-sonner-toast]"));
    assert.equal(await focused(page), "#toast-demo", "focus returns where it was before Alt+T");
  },

  "Esc with focus in a toast behind the front one moves focus to the front toast (not <body>)": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-persistent");
    await page.click("#toast-success");
    await page.mouse("mouseMoved", 5, 5);
    await mounted(page, 2);
    await page.press("Alt+t");
    await page.until(() => document.querySelector("[data-sonner-toast]").dataset.expanded === "true");
    await page.eval(() => document.querySelector('[data-sonner-toast][data-index="1"]').focus());
    await page.press("Escape");
    await page.until(() => document.querySelector("[data-sonner-toast]").dataset.expanded === "false", { message: "Esc did not collapse" });
    assert.equal(await page.eval(() => document.activeElement.matches('[data-sonner-toast][data-front="true"]')), true, "focus is on the front toast");
    assert.equal(await page.eval(() => document.querySelector('[data-sonner-toast][data-index="1"]').inert), true);
  },

  "JS API: unsafe action hrefs become #": async ({ page, assert }) => {
    await clearFlash(page);
    await page.eval(() => Castanet.toast("x", { action: { label: "Go", href: " JavaScript:alert(1)" }, duration: Infinity }));
    await mounted(page, 1);
    assert.equal(await page.eval(() => document.querySelector("[data-sonner-toast] a[data-action]").getAttribute("href")), "#");
  },

  "collapsed toasts behind the front one are inert (not tabbable)": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-success");
    await page.click("#toast-error");
    await page.mouse("mouseMoved", 5, 5);
    await mounted(page, 2);
    const inert = await page.eval(() => [...document.querySelectorAll("[data-sonner-toast]")].map((li) => li.inert));
    assert.deepEqual(inert, [false, true]);
  },

  "swipe: dragging right past the threshold dismisses; a short drag springs back": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-persistent");
    await page.mouse("mouseMoved", 5, 5);
    await mounted(page, 1);
    const r = await rect(page, "[data-sonner-toast] [data-title]");
    const y = r.top + r.height / 2;
    const x = r.left + 60;
    const drag = async (dx) => {
      await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
      for (let i = 1; i <= 5; i++) {
        await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + (dx * i) / 5, y, button: "left", buttons: 1 });
        await wait(60);
      }
      await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x + dx, y, button: "left", buttons: 0, clickCount: 1 });
    };
    await drag(10);
    await wait(100);
    assert.equal(await live(page), 1, "short slow drag: stays");
    assert.equal(await attr(page, "[data-sonner-toast]", "data-swiping"), "false");
    await drag(120);
    await page.until(() => document.querySelector("[data-sonner-toast]")?.dataset.swipeOut === "true" || !document.querySelector("[data-sonner-toast]"), { message: "not swiped out" });
    await page.until(() => !document.querySelector("[data-sonner-toast]"));
  },

  "promise: loading, then success with the resolved value": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-promise");
    await page.until(() => document.querySelector('[data-sonner-toast][data-type="loading"]'));
    assert.equal(await page.eval(() => document.querySelector("[data-sonner-toast] [data-title]").textContent), "Loading...");
    assert.equal(await attr(page, "[data-sonner-toast]", "data-promise"), "true");
    await page.until(() => document.querySelector('[data-sonner-toast][data-type="success"]'), { timeout: 3000 });
    assert.equal(await page.eval(() => document.querySelector("[data-sonner-toast] [data-title]").textContent), "Sonner toast has been added");
    assert.equal(await live(page), 1, "updated in place");
  },

  "same id replaces the toast; dismiss(id) removes only it": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-loading");
    await page.click("#toast-loading");
    await mounted(page, 1);
    await page.eval(() => Castanet.toast.success("Uploaded", { id: "upload" }));
    await wait(50);
    assert.equal(await live(page), 1);
    assert.equal(await attr(page, "[data-sonner-toast]", "data-type"), "success");
    await page.eval(() => Castanet.toast("Other"));
    await page.eval(() => Castanet.toast.dismiss("upload"));
    await page.until(() => document.querySelectorAll("[data-sonner-toast]").length === 1);
    assert.equal(await page.eval(() => document.querySelector("[data-sonner-toast] [data-title]").textContent), "Other");
  },

  "rich colors and positions": async ({ page, assert }) => {
    await clearFlash(page);
    await page.eval(() => Castanet.toast.error("Rich", { richColors: true }));
    await page.eval(() => Castanet.toast.error("Plain"));
    await mounted(page, 2);
    await page.mouse("mouseMoved", 5, 5);
    const bgs = await page.eval(() => [...document.querySelectorAll("[data-sonner-toast]")].map((li) => getComputedStyle(li).backgroundColor));
    assert.notEqual(bgs[0], bgs[1]);
    await clearFlash(page);
    await page.click("#toast-position-top-center");
    await mounted(page, 1);
    const r = await rect(page, "[data-sonner-toast]");
    assert.near(r.top, 24, 1);
    assert.near(r.left + r.width / 2, await page.eval(() => document.documentElement.clientWidth / 2), 1.5);
    assert.equal(await attr(page, "[data-sonner-toast]", "data-y-position"), "top");
  },

  "important toasts are assertive; textContent only (no HTML injection)": async ({ page, assert }) => {
    await clearFlash(page);
    await page.click("#toast-important");
    await page.eval(() => Castanet.toast("<img src=x onerror=alert(1)>"));
    await mounted(page, 2);
    assert.equal(await page.eval(() => document.querySelector('[data-type="error"]').getAttribute("aria-live")), "assertive");
    assert.equal(await page.eval(() => document.querySelectorAll("[data-sonner-toast] img").length), 0);
  },
};
