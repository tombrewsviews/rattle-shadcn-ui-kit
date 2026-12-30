// Command: cmdk port (js/command.js): markup/ARIA, filtering and ranking, keyboard, pointer, links,
// CommandDialog and its shortcut.
import { attr, focused } from "./lib/dom.mjs";

const selectedText = (page, root) =>
  page.eval((r) => {
    const s = document.querySelector(`${r} [cmdk-item][data-selected="true"]`);
    return s ? s.textContent.trim() : null;
  }, root);
const visible = (page, root) =>
  page.eval((r) =>
    [...document.querySelectorAll(`${r} [cmdk-item]`)].filter((i) => i.offsetParent !== null).map((i) => i.textContent.trim()), root);
const typeIn = async (page, input, text) => {
  await page.eval((s) => document.querySelector(s).focus(), input);
  await page.type(text);
};
const clear = (page, input) =>
  page.eval((s) => {
    const i = document.querySelector(s);
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }, input);

export default {
  "markup and ARIA: combobox input, listbox, labelled groups, first item selected": async ({ page, assert }) => {
    const info = await page.eval(() => {
      const root = document.getElementById("command-demo");
      const input = document.getElementById("command-demo-input");
      const list = document.getElementById("command-demo-list");
      const first = root.querySelector("[cmdk-item]");
      const group = root.querySelector("[cmdk-group-items]");
      return {
        slot: root.dataset.slot,
        role: input.getAttribute("role"),
        controls: input.getAttribute("aria-controls") === list.id,
        expanded: input.getAttribute("aria-expanded"),
        auto: input.getAttribute("aria-autocomplete"),
        active: input.getAttribute("aria-activedescendant") === first.id,
        listRole: list.getAttribute("role"),
        listLabel: list.getAttribute("aria-label"),
        firstSel: [first.getAttribute("aria-selected"), first.dataset.selected],
        groupRole: group.getAttribute("role"),
        groupLabel: document.getElementById(group.getAttribute("aria-labelledby")).textContent,
        empty: root.querySelector("[cmdk-empty]").hidden,
        disabled: [document.getElementById("demo-calculator").getAttribute("aria-disabled"), document.getElementById("demo-calculator").dataset.disabled],
        options: root.querySelectorAll("[role=option]").length,
      };
    });
    assert.deepEqual(info, {
      slot: "command",
      role: "combobox",
      controls: true,
      expanded: "true",
      auto: "list",
      active: true,
      listRole: "listbox",
      listLabel: "Suggestions",
      firstSel: ["true", "true"],
      groupRole: "group",
      groupLabel: "Suggestions",
      empty: true,
      disabled: ["true", "true"],
      options: 6,
    });
    const bg = await page.eval(() => {
      const items = document.querySelectorAll("#command-demo [cmdk-item]");
      return [getComputedStyle(items[0]).backgroundColor, getComputedStyle(items[1]).backgroundColor];
    });
    assert.notEqual(bg[0], bg[1], "the selected item has the accent background");
  },

  "keyboard: arrows skip disabled, no wrap; Home End; Ctrl+N/P; Alt+arrows jump groups": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("command-demo-input").focus());
    await page.press("ArrowDown");
    assert.equal(await selectedText(page, "#command-demo"), "Search Emoji");
    await page.press("ArrowDown");
    assert.equal(await selectedText(page, "#command-demo"), "Profile⌘P", "Calculator (disabled) is skipped");
    await page.press("End");
    assert.equal(await selectedText(page, "#command-demo"), "Settings⌘S");
    await page.press("ArrowDown");
    assert.equal(await selectedText(page, "#command-demo"), "Settings⌘S", "no loop by default");
    await page.press("Home");
    assert.equal(await selectedText(page, "#command-demo"), "Calendar");
    await page.press("ArrowUp");
    assert.equal(await selectedText(page, "#command-demo"), "Calendar");
    await page.press("Control+n");
    assert.equal(await selectedText(page, "#command-demo"), "Search Emoji");
    await page.press("Control+p");
    assert.equal(await selectedText(page, "#command-demo"), "Calendar");
    await page.press("Alt+ArrowDown");
    assert.equal(await selectedText(page, "#command-demo"), "Profile⌘P", "next group");
    await page.press("Alt+ArrowUp");
    assert.equal(await selectedText(page, "#command-demo"), "Calendar", "previous group");
    assert.equal(await focused(page), "#command-demo-input", "focus stays in the input");
    const active = await page.eval(() => document.getElementById(document.getElementById("command-demo-input").getAttribute("aria-activedescendant")).textContent);
    assert.equal(active, "Calendar");
  },

  "filtering: hides non-matches, empty groups and separators; empty state; clearing restores": async ({ page, assert }) => {
    await typeIn(page, "#command-demo-input", "cal");
    assert.deepEqual(await visible(page, "#command-demo"), ["Calendar", "Calculator"]);
    assert.equal(await selectedText(page, "#command-demo"), "Calendar", "best match selected");
    const hidden = await page.eval(() => ({
      settings: document.querySelectorAll("#command-demo [cmdk-group]")[1].hidden,
      sep: document.querySelector("#command-demo [cmdk-separator]").hidden,
      empty: document.querySelector("#command-demo [cmdk-empty]").hidden,
    }));
    assert.deepEqual(hidden, { settings: true, sep: true, empty: true });
    await page.type("zz");
    assert.deepEqual(await visible(page, "#command-demo"), []);
    assert.equal(await page.eval(() => document.querySelector("#command-demo [cmdk-empty]").offsetParent !== null), true, "empty state shown");
    assert.equal(await page.eval(() => document.getElementById("command-demo-input").hasAttribute("aria-activedescendant")), false);
    await clear(page, "#command-demo-input");
    assert.deepEqual(await visible(page, "#command-demo"), ["Calendar", "Search Emoji", "Calculator", "Profile⌘P", "Billing⌘B", "Settings⌘S"]);
    assert.equal(await page.eval(() => document.querySelector("#command-demo [cmdk-separator]").hidden), false);
  },

  "ranking: better matches first (command-score), original order back on clear": async ({ page, assert }) => {
    await typeIn(page, "#command-scroll-input", "0");
    const v = await visible(page, "#command-scroll");
    assert.deepEqual(v.slice(0, 5), ["Issue #1010", "Issue #1020", "Issue #1030", "Issue #1040", "Issue #1001"], "a match at the end ranks above one that leaves characters");
    await clear(page, "#command-scroll-input");
    const back = await visible(page, "#command-scroll");
    assert.equal(back[0], "Issue #1001");
    assert.equal(back[9], "Issue #1010");
    await clear(page, "#command-options-input");
    await typeIn(page, "#command-options-input", "red");
    const opts = await visible(page, "#command-options");
    assert.ok(opts.includes("Cherry"), `keywords match: ${opts}`);
    assert.ok(!opts.includes("Apple"));
  },

  "pointer: hover selects, click chooses (castanet:select); disabled ignored": async ({ page, assert }) => {
    await page.eval(() => {
      window.__picked = [];
      document.addEventListener("castanet:select", (e) => window.__picked.push(e.detail.value));
    });
    await page.hover("#command-demo [cmdk-item]:nth-child(2)");
    assert.equal(await selectedText(page, "#command-demo"), "Search Emoji");
    await page.click("#command-demo [cmdk-item]:nth-child(2)");
    await page.click("#demo-calculator");
    assert.deepEqual(await page.eval(() => window.__picked), ["Search Emoji"]);
    assert.equal(await selectedText(page, "#command-demo"), "Search Emoji", "hovering a disabled item doesn't select it");
  },

  "Enter chooses; link items navigate unless cancelled": async ({ page, assert }) => {
    await page.eval(() => {
      window.__picked = [];
      document.addEventListener("castanet:select", (e) => window.__picked.push(e.detail.value));
    });
    await page.eval(() => document.getElementById("command-demo-input").focus());
    await page.press("ArrowDown");
    await page.press("Enter");
    assert.deepEqual(await page.eval(() => window.__picked), ["Search Emoji"]);
    await typeIn(page, "#command-options-input", "docu");
    assert.equal(await selectedText(page, "#command-options"), "Documentation");
    await page.press("Enter");
    await page.until(() => location.hash === "#docs", { message: "the link item navigated" });
    await page.eval(() => document.addEventListener("castanet:select", (e) => e.preventDefault()));
    await clear(page, "#command-options-input");
    await typeIn(page, "#command-options-input", "git");
    await page.press("Enter");
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(await page.eval(() => location.hash), "#docs", "a cancelled select doesn't navigate");
  },

  "options: default value, looping, force-mounted group and always-rendered separator": async ({ page, assert }) => {
    assert.equal(await selectedText(page, "#command-options"), "Banana", "Command::value selects it");
    await page.eval(() => document.getElementById("command-options-input").focus());
    await page.press("Home");
    await page.press("ArrowUp");
    assert.equal(await selectedText(page, "#command-options"), "Help and feedback", "looping wraps to the last");
    await page.press("ArrowDown");
    assert.equal(await selectedText(page, "#command-options"), "Apple");
    await page.type("zzz");
    assert.deepEqual(await visible(page, "#command-options"), ["Help and feedback"], "force-mounted items stay");
    assert.equal(await page.eval(() => document.getElementById("command-options-empty").hidden), false, "nothing matched: empty shows (as cmdk)");
    assert.equal(await page.eval(() => document.querySelector("#command-options [cmdk-separator]").hidden), false);
  },

  "scrolling: the selection stays in view": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("command-scroll-input").focus());
    await page.press("End");
    const r = await page.eval(() => {
      const l = document.getElementById("command-scroll-list");
      const s = l.querySelector("[data-selected=true]").getBoundingClientRect();
      const lr = l.getBoundingClientRect();
      return { st: l.scrollTop, inView: s.bottom <= lr.bottom + 1 && s.top >= lr.top - 1, h: lr.height };
    });
    assert.ok(r.st > 0 && r.inView, JSON.stringify(r));
    assert.equal(r.h, 300, "max-h-[300px]");
  },

  "CommandDialog: trigger opens with focus in the input, Escape closes, shortcut toggles": async ({ page, assert }) => {
    await page.click("#open-command-dialog");
    await page.until(() => document.getElementById("command-dialog").open);
    await page.settle();
    assert.equal(await focused(page), "#command-dialog-input");
    assert.equal(await attr(page, "#command-dialog", "aria-labelledby") !== null, true);
    const title = await page.eval(() => document.getElementById(document.getElementById("command-dialog").getAttribute("aria-labelledby")).textContent);
    assert.equal(title, "Command Palette");
    const pad = await page.eval(() => getComputedStyle(document.getElementById("command-dialog")).paddingTop);
    assert.equal(pad, "0px", "p-0");
    const h = await page.eval(() => document.getElementById("command-dialog-input").getBoundingClientRect().height);
    assert.equal(h, 48, "h-12 input in the dialog");
    // new-york-v4 has no [cmdk-input-wrapper], so its `[&_[cmdk-input-wrapper]_svg]:h-5` never applies.
    const icon = await page.eval(() => document.querySelector("#command-dialog [data-slot=command-input-wrapper] svg").getBoundingClientRect().width);
    assert.equal(icon, 16, "search icon stays size-4, as in shadcn");
    await page.type("bil");
    assert.equal(await selectedText(page, "#command-dialog"), "Billing⌘B");
    await page.press("Escape");
    await page.until(() => !document.getElementById("command-dialog").open);
    assert.equal(await focused(page), "#open-command-dialog");
    await page.press("Control+j");
    await page.until(() => document.getElementById("command-dialog").open);
    await page.settle();
    assert.equal(await page.eval(() => document.getElementById("command-dialog-input").value), "", "re-opening starts a new search");
    assert.equal((await visible(page, "#command-dialog")).length, 6);
    await page.press("Control+j");
    await page.until(() => !document.getElementById("command-dialog").open);
  },

  "re-init is idempotent": async ({ page, assert }) => {
    await page.eval(() => window.Castanet.init(document));
    await page.eval(() => document.getElementById("command-demo-input").focus());
    await page.press("ArrowDown");
    assert.equal(await selectedText(page, "#command-demo"), "Search Emoji");
  },
};
