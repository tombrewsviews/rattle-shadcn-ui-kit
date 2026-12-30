/*
 * Command (port path C). Behaviour modelled on cmdk (MIT, Paco Coursey), including its ranking
 * function command-score (MIT, Superhuman).
 *
 * Markup (src/command.rt): a [cmdk-root] (data-should-filter, data-loop, data-vim-bindings,
 * data-value) with an [cmdk-input], an [cmdk-list] of [cmdk-group]s ([cmdk-group-heading] +
 * [cmdk-group-items]) and [cmdk-item]s (data-value, data-keywords, data-disabled), [cmdk-empty] and
 * [cmdk-separator]s. A CommandDialog is a <dialog data-castanet-modal> around it; with
 * data-command-shortcut="k" ⌘K / Ctrl+K toggles it.
 *
 * - Typing filters and ranks the items (groups sorted by their best item), selects the first match,
 *   hides empty groups and (while searching) separators, and shows [cmdk-empty] when nothing matches.
 * - ↓ ↑, Ctrl+N/J and Ctrl+P/K (vim bindings), Home End, ⌘↓/⌘↑ (first/last), Alt+↓/↑ (next or
 *   previous group) move the selection; data-loop wraps. Pointer movement selects. Enter or a click
 *   chooses: castanet:select (cancelable) on the item; link items then navigate.
 * - Focus stays in the input; aria-activedescendant follows the selection, aria-selected and
 *   data-selected mark it.
 */
(function (C) {
  "use strict";
  var ITEM = "[cmdk-item]";
  var states = new WeakMap(); // root -> state

  // ---- command-score (ported from the command-score package used by cmdk)
  var SCORE_CONTINUE_MATCH = 1;
  var SCORE_SPACE_WORD_JUMP = 0.9;
  var SCORE_NON_SPACE_WORD_JUMP = 0.8;
  var SCORE_CHARACTER_JUMP = 0.17;
  var SCORE_TRANSPOSITION = 0.1;
  var PENALTY_SKIPPED = 0.999;
  var PENALTY_CASE_MISMATCH = 0.9999;
  var PENALTY_NOT_COMPLETE = 0.99;
  var IS_GAP_REGEXP = /[\\\/_+.#"@\[\(\{&]/;
  var COUNT_GAPS_REGEXP = /[\\\/_+.#"@\[\(\{&]/g;
  var IS_SPACE_REGEXP = /[\s-]/;
  var COUNT_SPACE_REGEXP = /[\s-]/g;

  function scoreInner(str, abbr, lowerStr, lowerAbbr, si, ai, memo) {
    if (ai === abbr.length) return si === str.length ? SCORE_CONTINUE_MATCH : PENALTY_NOT_COMPLETE;
    var key = si + "," + ai;
    if (memo[key] !== undefined) return memo[key];
    var ch = lowerAbbr.charAt(ai);
    var index = lowerStr.indexOf(ch, si);
    var high = 0;
    var score, transposed, breaks;
    while (index >= 0) {
      score = scoreInner(str, abbr, lowerStr, lowerAbbr, index + 1, ai + 1, memo);
      if (score > high) {
        if (index === si) {
          score *= SCORE_CONTINUE_MATCH;
        } else if (IS_GAP_REGEXP.test(str.charAt(index - 1))) {
          score *= SCORE_NON_SPACE_WORD_JUMP;
          breaks = str.slice(si, index - 1).match(COUNT_GAPS_REGEXP);
          if (breaks && si > 0) score *= Math.pow(PENALTY_SKIPPED, breaks.length);
        } else if (IS_SPACE_REGEXP.test(str.charAt(index - 1))) {
          score *= SCORE_SPACE_WORD_JUMP;
          breaks = str.slice(si, index - 1).match(COUNT_SPACE_REGEXP);
          if (breaks && si > 0) score *= Math.pow(PENALTY_SKIPPED, breaks.length);
        } else {
          score *= SCORE_CHARACTER_JUMP;
          if (si > 0) score *= Math.pow(PENALTY_SKIPPED, index - si);
        }
        if (str.charAt(index) !== abbr.charAt(ai)) score *= PENALTY_CASE_MISMATCH;
      }
      if (
        (score < SCORE_TRANSPOSITION && lowerStr.charAt(index - 1) === lowerAbbr.charAt(ai + 1)) ||
        (lowerAbbr.charAt(ai + 1) === lowerAbbr.charAt(ai) && lowerStr.charAt(index - 1) !== lowerAbbr.charAt(ai))
      ) {
        transposed = scoreInner(str, abbr, lowerStr, lowerAbbr, index + 1, ai + 2, memo);
        if (transposed * SCORE_TRANSPOSITION > score) score = transposed * SCORE_TRANSPOSITION;
      }
      if (score > high) high = score;
      index = lowerStr.indexOf(ch, index + 1);
    }
    memo[key] = high;
    return high;
  }
  function formatInput(s) {
    return s.toLowerCase().replace(COUNT_SPACE_REGEXP, " ");
  }
  function commandScore(str, abbr, keywords) {
    str = keywords && keywords.length ? str + " " + keywords.join(" ") : str;
    return scoreInner(str, abbr, formatInput(str), formatInput(abbr), 0, 0, {});
  }

  // ---- helpers

  function q(el, sel) {
    return el.querySelector(sel);
  }
  function own(st, el) {
    return el.closest("[cmdk-root]") === st.root;
  }
  function itemsOf(st) {
    return Array.prototype.filter.call(st.root.querySelectorAll(ITEM), function (it) { return own(st, it); });
  }
  function visibleItems(st) {
    return itemsOf(st).filter(function (it) {
      return !it.hidden && !(it.closest("[cmdk-group]") || {}).hidden && it.getAttribute("data-disabled") !== "true";
    });
  }
  function valueOf(it) {
    return it.getAttribute("data-value") || "";
  }
  function groupOf(it) {
    return it.closest("[cmdk-group]");
  }

  function select(st, item, scroll) {
    if (st.selected === item) return;
    if (st.selected) {
      st.selected.setAttribute("aria-selected", "false");
      st.selected.setAttribute("data-selected", "false");
    }
    st.selected = item || null;
    if (st.input) {
      if (item) st.input.setAttribute("aria-activedescendant", C.ensureId(item, "castanet-command-item"));
      else st.input.removeAttribute("aria-activedescendant");
    }
    if (!item) return;
    item.setAttribute("aria-selected", "true");
    item.setAttribute("data-selected", "true");
    if (scroll !== false) scrollTo(st, item);
    C.emit(st.root, "castanet:value-change", { value: valueOf(item) });
  }

  function scrollTo(st, item) {
    var group = groupOf(item);
    var heading = group && q(group, "[cmdk-group-heading]");
    if (heading && visibleItems(st).filter(function (i) { return groupOf(i) === group; })[0] === item) {
      // The first item of a group: bring its heading into view too.
      heading.scrollIntoView({ block: "nearest" });
    }
    item.scrollIntoView({ block: "nearest" });
  }

  function filter(st) {
    var search = st.input ? st.input.value : "";
    var items = itemsOf(st);
    var shouldFilter = st.root.getAttribute("data-should-filter") !== "false";
    var scores = new Map();
    var count = 0;
    items.forEach(function (it) {
      var forced = it.getAttribute("data-force-mount") === "true" || (groupOf(it) && groupOf(it).getAttribute("data-force-mount") === "true");
      var kw = (it.getAttribute("data-keywords") || "").split(/\s+/).filter(Boolean);
      // As cmdk: force-mounted items stay visible but keep their real score (for sorting and
      // for the empty state).
      var s = !search || !shouldFilter ? 1 : commandScore(valueOf(it), search, kw);
      scores.set(it, s);
      it.hidden = s <= 0 && !forced;
      if (s > 0) count++;
    });
    var groups = Array.prototype.filter.call(st.root.querySelectorAll("[cmdk-group]"), function (g) { return own(st, g); });
    groups.forEach(function (g) {
      if (g.getAttribute("data-force-mount") === "true") {
        g.hidden = false;
        return;
      }
      g.hidden = !Array.prototype.some.call(g.querySelectorAll(ITEM), function (it) { return !it.hidden; });
    });
    Array.prototype.forEach.call(st.root.querySelectorAll("[cmdk-separator]"), function (sep) {
      if (own(st, sep)) sep.hidden = !!search && sep.getAttribute("data-always-render") !== "true";
    });
    if (st.empty) st.empty.hidden = count > 0;
    sort(st, search && shouldFilter ? scores : null, groups);
    if (st.list) {
      var sizer = q(st.list, "[cmdk-list-sizer]") || st.list;
      st.list.style.setProperty("--cmdk-list-height", sizer.offsetHeight + "px");
    }
    if (st.input) st.input.setAttribute("aria-expanded", "true");
    return count;
  }

  // Ranks items inside each items container by score (stable), and groups by their best item. An
  // empty search restores the original order.
  function sort(st, scores, groups) {
    var containers = [];
    itemsOf(st).forEach(function (it) {
      if (containers.indexOf(it.parentNode) < 0) containers.push(it.parentNode);
    });
    containers.forEach(function (box) {
      var kids = Array.prototype.filter.call(box.children, function (c) { return c.matches(ITEM); });
      kids
        .slice()
        .sort(function (a, b) {
          var d = scores ? scores.get(b) - scores.get(a) : 0;
          return d || st.order.get(a) - st.order.get(b);
        })
        .forEach(function (it) { box.appendChild(it); });
    });
    var parents = [];
    groups.forEach(function (g) {
      if (parents.indexOf(g.parentNode) < 0) parents.push(g.parentNode);
    });
    parents.forEach(function (parent) {
      var gs = Array.prototype.filter.call(parent.children, function (c) { return c.matches("[cmdk-group]"); });
      if (gs.length < 2) return;
      var best = function (g) {
        var m = 0;
        Array.prototype.forEach.call(g.querySelectorAll(ITEM), function (it) {
          if (scores && scores.get(it) > m) m = scores.get(it);
        });
        return m;
      };
      var sorted = gs.slice().sort(function (a, b) {
        var d = scores ? best(b) - best(a) : 0;
        return d || st.order.get(a) - st.order.get(b);
      });
      // Swap the groups into the slots they occupied, so separators and other children stay put.
      var placeholders = gs.map(function (g) {
        var p = document.createComment("");
        parent.insertBefore(p, g);
        return p;
      });
      sorted.forEach(function (g, i) { parent.insertBefore(g, placeholders[i]); });
      placeholders.forEach(function (p) { p.remove(); });
    });
  }

  function move(st, delta) {
    var items = visibleItems(st);
    if (!items.length) return;
    var i = items.indexOf(st.selected);
    var next = i + delta;
    if (st.root.getAttribute("data-loop") === "true") next = (next + items.length) % items.length;
    else next = Math.max(0, Math.min(items.length - 1, next));
    if (i < 0) next = delta > 0 ? 0 : items.length - 1;
    select(st, items[next]);
  }

  function moveGroup(st, delta) {
    var items = visibleItems(st);
    var cur = st.selected && groupOf(st.selected);
    var groups = [];
    items.forEach(function (it) {
      var g = groupOf(it);
      if (g && groups.indexOf(g) < 0) groups.push(g);
    });
    var gi = groups.indexOf(cur) + delta;
    if (st.root.getAttribute("data-loop") === "true") gi = (gi + groups.length) % groups.length;
    var g = groups[gi];
    if (!g) {
      move(st, delta);
      return;
    }
    select(st, items.filter(function (it) { return groupOf(it) === g; })[0]);
  }

  // Enter: a link item is clicked (the click handler reports it and it navigates unless cancelled).
  function choose(st, item) {
    if (!item || item.getAttribute("data-disabled") === "true") return;
    select(st, item, false);
    if (item.tagName === "A" && item.hasAttribute("href")) item.click();
    else C.emit(item, "castanet:select", { value: valueOf(item) }, true);
  }

  function setup(root) {
    var st = {
      root: root,
      input: Array.prototype.filter.call(root.querySelectorAll("[cmdk-input]"), function (i) { return i.closest("[cmdk-root]") === root; })[0] || null,
      list: q(root, "[cmdk-list]"),
      empty: q(root, "[cmdk-empty]"),
      selected: null,
      order: new Map(),
    };
    states.set(root, st);
    var n = 0;
    Array.prototype.forEach.call(root.querySelectorAll(ITEM + ", [cmdk-group]"), function (el) { st.order.set(el, n++); });
    itemsOf(st).forEach(function (it) {
      C.ensureId(it, "castanet-command-item");
      if (!it.hasAttribute("data-value")) it.setAttribute("data-value", (it.textContent || "").trim());
    });
    Array.prototype.forEach.call(root.querySelectorAll("[cmdk-group]"), function (g) {
      var h = q(g, "[cmdk-group-heading]");
      var box = q(g, "[cmdk-group-items]");
      if (h && box) box.setAttribute("aria-labelledby", C.ensureId(h, "castanet-command-heading"));
    });
    if (st.list && st.input) {
      st.input.setAttribute("aria-controls", C.ensureId(st.list, "castanet-command-list"));
      var label = q(root, "[cmdk-label]");
      if (label) {
        label.setAttribute("for", C.ensureId(st.input, "castanet-command-input"));
        st.input.setAttribute("aria-labelledby", C.ensureId(label, "castanet-command-label"));
      }
    }
    filter(st);
    var initial = root.getAttribute("data-value");
    var first = visibleItems(st).filter(function (it) { return initial !== null && valueOf(it) === initial; })[0] || visibleItems(st)[0];
    select(st, first, false);

    if (st.input) {
      st.input.addEventListener("input", function () {
        filter(st);
        C.emit(root, "castanet:search", { search: st.input.value });
        var vis = visibleItems(st);
        if (st.selected) {
          st.selected.setAttribute("aria-selected", "false");
          st.selected.setAttribute("data-selected", "false");
          st.selected = null;
        }
        select(st, vis[0]);
        if (st.list) st.list.scrollTop = 0;
      });
    }

    root.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
      var dlg = root.closest("dialog[data-command-shortcut]");
      // A dialog's own Ctrl+<key> shortcut wins over the vim binding on that key.
      var vim = root.getAttribute("data-vim-bindings") !== "false" && e.ctrlKey && !(dlg && dlg.getAttribute("data-command-shortcut") === e.key.toLowerCase());
      var k = e.key;
      if (k === "ArrowDown" || (vim && (k === "n" || k === "j"))) {
        e.preventDefault();
        if (e.metaKey) select(st, visibleItems(st).slice(-1)[0]);
        else if (e.altKey) moveGroup(st, 1);
        else move(st, 1);
      } else if (k === "ArrowUp" || (vim && (k === "p" || k === "k"))) {
        e.preventDefault();
        if (e.metaKey) select(st, visibleItems(st)[0]);
        else if (e.altKey) moveGroup(st, -1);
        else move(st, -1);
      } else if (k === "Home") {
        e.preventDefault();
        select(st, visibleItems(st)[0]);
      } else if (k === "End") {
        e.preventDefault();
        select(st, visibleItems(st).slice(-1)[0]);
      } else if (k === "Enter") {
        e.preventDefault();
        choose(st, st.selected);
      }
    });

    root.addEventListener("pointermove", function (e) {
      var it = e.target.closest && e.target.closest(ITEM);
      if (!it || !own(st, it) || it.getAttribute("data-disabled") === "true") return;
      select(st, it, false);
    });
    root.addEventListener("click", function (e) {
      var it = e.target.closest && e.target.closest(ITEM);
      if (!it || !own(st, it)) return;
      if (it.getAttribute("data-disabled") === "true") {
        e.preventDefault();
        return;
      }
      select(st, it, false);
      if (!C.emit(it, "castanet:select", { value: valueOf(it) }, true)) e.preventDefault();
    });
    // Keep focus in the input when the list is clicked.
    root.addEventListener("mousedown", function (e) {
      if (st.input && e.target.closest && e.target.closest("[cmdk-list]") && document.activeElement === st.input) e.preventDefault();
    });
  }

  C.register("command", function (root) {
    C.claim(root, "[cmdk-root]", "command").forEach(setup);
  });

  // CommandDialog: opening focuses the input and starts from a clean search.
  document.addEventListener("castanet:open", function (e) {
    var d = e.target;
    if (!d.matches || !d.matches("dialog.cn-command-dialog-content")) return;
    var root = q(d, "[cmdk-root]");
    var st = root && states.get(root);
    if (!st || !st.input) return;
    if (st.input.value) {
      st.input.value = "";
      st.input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    C.focus(st.input);
  });

  // ⌘K / Ctrl+K style shortcuts (data-command-shortcut on the dialog).
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey || e.key.length !== 1) return;
    var d = document.querySelector('dialog[data-command-shortcut="' + CSS.escape(e.key.toLowerCase()) + '"]');
    if (!d) return;
    e.preventDefault();
    if (d.open) C.modal.close(d);
    else C.modal.open(d, document.activeElement);
  });
})(window.Castanet);
