/*
 * Combobox (port path C). Behaviour modelled on Base UI's Combobox (MIT) and the WAI-ARIA APG
 * combobox pattern (list autocomplete, focus stays in the input, aria-activedescendant).
 *
 * Markup (src/combobox.rt): a [data-slot=combobox] root (data-multiple, data-disabled,
 * data-auto-highlight) holding hidden inputs [data-slot=combobox-hidden-input] (the value), an
 * input ([data-combobox-input]: in an input group, in [data-slot=combobox-chips], or inside the
 * content for a button trigger [data-combobox-trigger]), and a [data-slot=combobox-content]
 * popover with [data-slot=combobox-item] options (data-value, data-label).
 *
 * - Typing opens and filters (case- and accent-insensitive "contains"); groups without matches and,
 *   while filtering, separators hide; the content gets data-empty when nothing matches.
 * - ↓ / ↑ open (highlighting the selected item, else the first / last) and move the highlight;
 *   Home / End while open; hover highlights; Enter or click selects; Esc closes; Tab, blur and a
 *   pointer down outside close. Clicking the input or the chevron button toggles the list.
 * - Single: the input shows the selected label; closing restores it (an emptied input clears the
 *   value). Multiple: items toggle, the list stays open, chips mirror the value; Backspace in the
 *   empty input removes the last chip; a chip's X removes it.
 * - Button trigger: opens the list and focuses the search input inside it; the
 *   [data-slot=combobox-value] shows the selection.
 */
(function (C) {
  "use strict";
  var ITEM = '[data-slot="combobox-item"]';
  var openSt = null;

  function q(el, sel) {
    return el ? el.querySelector(sel) : null;
  }
  function qa(el, sel) {
    return el ? Array.prototype.slice.call(el.querySelectorAll(sel)) : [];
  }
  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }
  function labelOf(item) {
    return item.getAttribute("data-label") || (item.textContent || "").trim();
  }
  function items(st) {
    return qa(st.content, ITEM);
  }
  function shownItems(st) {
    return items(st).filter(function (it) { return !it.hidden && !C.isDisabled(it) && !(it.closest('[data-slot="combobox-group"]') || {}).hidden; });
  }
  function itemFor(st, value) {
    return items(st).filter(function (it) { return it.getAttribute("data-value") === value; })[0] || null;
  }
  function isOpen(st) {
    return st.content.hasAttribute("data-open");
  }
  function multiple(st) {
    return st.root.hasAttribute("data-multiple");
  }
  function values(st) {
    return qa(st.root, '[data-slot="combobox-hidden-input"]')
      .filter(function (i) { return !i.closest("template"); })
      .map(function (i) { return i.value; });
  }

  // ---- value

  function setValues(st, vals, emit) {
    var before = values(st).join("\u0000");
    var inputs = qa(st.root, '[data-slot="combobox-hidden-input"]').filter(function (i) { return !i.closest("template"); });
    inputs.forEach(function (i) { i.remove(); });
    var tpl = q(st.root, 'template[data-slot="combobox-value-template"]');
    var added = vals.map(function (v) {
      var input = tpl && tpl.content.firstElementChild ? tpl.content.firstElementChild.cloneNode(true) : document.createElement("input");
      if (!tpl) {
        input.type = "hidden";
        input.setAttribute("data-slot", "combobox-hidden-input");
      }
      input.value = v;
      st.root.insertBefore(input, tpl || null);
      return input;
    });
    render(st);
    if (emit && before !== vals.join("\u0000")) {
      (added.length ? added : [st.root]).forEach(function (i) {
        if (i !== st.root) i.dispatchEvent(new Event("change", { bubbles: true }));
      });
      C.emit(st.root, "castanet:value-change", { value: multiple(st) ? vals.slice() : vals[0] || "", values: vals.slice() });
    }
  }

  // Mirrors the value into items, the input text, the chips and the trigger's Value.
  function render(st) {
    var vals = values(st);
    items(st).forEach(function (it) {
      var on = vals.indexOf(it.getAttribute("data-value")) >= 0;
      it.setAttribute("aria-selected", on ? "true" : "false");
      if (on) it.setAttribute("data-selected", "");
      else it.removeAttribute("data-selected");
    });
    if (st.value) {
      var labels = vals.map(function (v) { var it = itemFor(st, v); return it ? labelOf(it) : v; });
      st.value.textContent = labels.length ? labels.join(", ") : st.value.getAttribute("data-placeholder-text") || "";
      if (labels.length) st.trigger && st.trigger.removeAttribute("data-placeholder");
      else st.trigger && st.trigger.setAttribute("data-placeholder", "");
    }
    if (st.chips) renderChips(st, vals);
    else if (!multiple(st) && st.input && !st.popupInput) {
      var sel = vals.length ? itemFor(st, vals[0]) : null;
      if (!isOpen(st) || document.activeElement !== st.input) st.input.value = sel ? labelOf(sel) : vals[0] || "";
    }
    if (st.clear) st.clear.hidden = !vals.length && !(st.input && st.input.value);
  }

  function renderChips(st, vals) {
    var tpl = q(st.chips, 'template[data-slot="combobox-chip-template"]');
    var chips = qa(st.chips, '[data-slot="combobox-chip"]').filter(function (c) { return !c.closest("template"); });
    chips.forEach(function (c) {
      if (vals.indexOf(c.getAttribute("data-value")) < 0) c.remove();
    });
    var anchor = st.input && st.input.parentNode === st.chips ? st.input : null;
    vals.forEach(function (v) {
      var have = qa(st.chips, '[data-slot="combobox-chip"]').filter(function (c) { return !c.closest("template") && c.getAttribute("data-value") === v; })[0];
      if (have) {
        st.chips.insertBefore(have, anchor);
        return;
      }
      if (!tpl || !tpl.content.firstElementChild) return;
      var chip = tpl.content.firstElementChild.cloneNode(true);
      chip.setAttribute("data-value", v);
      var text = q(chip, '[data-slot="combobox-chip-text"]') || chip;
      var it = itemFor(st, v);
      text.textContent = it ? labelOf(it) : v;
      st.chips.insertBefore(chip, anchor);
    });
  }

  function choose(st, item) {
    if (!item || C.isDisabled(item)) return;
    var v = item.getAttribute("data-value") || "";
    if (multiple(st)) {
      var vals = values(st);
      var i = vals.indexOf(v);
      if (i >= 0) vals.splice(i, 1);
      else vals.push(v);
      if (st.input) st.input.value = "";
      setValues(st, vals, true);
      filter(st);
      highlight(st, item.hidden ? shownItems(st)[0] : item);
      place(st);
    } else {
      if (st.input && !st.popupInput) st.input.value = labelOf(item);
      setValues(st, [v], true);
      close(st, true);
    }
  }

  // ---- filtering and highlight

  function query(st) {
    if (!st.input) return "";
    var text = st.input.value;
    if (!multiple(st) && !st.popupInput) {
      var sel = values(st)[0];
      var it = sel !== undefined ? itemFor(st, sel) : null;
      if (it && labelOf(it) === text) return ""; // showing the selection: list everything
    }
    return norm(text);
  }

  function filter(st) {
    var needle = query(st);
    var count = 0;
    items(st).forEach(function (it) {
      var match = !needle || norm(labelOf(it)).indexOf(needle) >= 0;
      it.hidden = !match;
      if (match) count++;
    });
    qa(st.content, '[data-slot="combobox-group"]').forEach(function (g) {
      g.hidden = !qa(g, ITEM).some(function (it) { return !it.hidden; });
    });
    qa(st.content, '[data-slot="combobox-separator"]').forEach(function (s) { s.hidden = !!needle; });
    [st.content, st.list].forEach(function (el) {
      if (!el) return;
      if (count) el.removeAttribute("data-empty");
      else el.setAttribute("data-empty", "");
    });
    if (st.highlighted && (st.highlighted.hidden || !st.content.contains(st.highlighted))) highlight(st, null);
    if (needle && st.root.hasAttribute("data-auto-highlight")) highlight(st, shownItems(st)[0]);
    return count;
  }

  function highlight(st, item, scroll) {
    if (st.highlighted && st.highlighted !== item) st.highlighted.removeAttribute("data-highlighted");
    st.highlighted = item || null;
    var owner = st.input;
    if (item) {
      item.setAttribute("data-highlighted", "");
      if (owner) owner.setAttribute("aria-activedescendant", C.ensureId(item, "castanet-combobox-item"));
      if (scroll !== false) item.scrollIntoView({ block: "nearest" });
    } else if (owner) {
      owner.removeAttribute("aria-activedescendant");
    }
  }

  function moveHighlight(st, e) {
    var list = shownItems(st);
    if (!list.length) return;
    var i = list.indexOf(st.highlighted);
    var k = e.key;
    var next;
    if (k === "ArrowDown") next = i < 0 ? list[0] : list[Math.min(list.length - 1, i + 1)];
    else if (k === "ArrowUp") next = i < 0 ? list[list.length - 1] : list[Math.max(0, i - 1)];
    else if (k === "Home") next = list[0];
    else if (k === "End") next = list[list.length - 1];
    if (next) highlight(st, next);
  }

  // ---- open / close / position

  function anchorOf(st) {
    var id = st.content.getAttribute("data-anchor");
    if (id) {
      var el = document.getElementById(id);
      if (el) return el;
    }
    if (st.content.getAttribute("data-chips") === "true" && st.chips) return st.chips;
    if (st.trigger && st.popupInput) return st.trigger;
    return st.input || st.trigger;
  }

  function place(st) {
    if (!isOpen(st)) return;
    var c = st.content;
    var anchor = anchorOf(st);
    var r = anchor.getBoundingClientRect();
    c.style.setProperty("--anchor-width", r.width + "px");
    c.style.setProperty("--anchor-height", r.height + "px");
    C.position(c, anchor, {
      side: st.side,
      align: st.align,
      sideOffset: st.sideOffset,
      alignOffset: st.alignOffset,
    });
    ["available-width", "available-height", "transform-origin"].forEach(function (k) {
      c.style.setProperty("--" + k, c.style.getPropertyValue("--castanet-" + k));
    });
  }

  function waitExit(el) {
    var anims = typeof el.getAnimations === "function" ? el.getAnimations().filter(function (a) {
      var t = a.effect && a.effect.getComputedTiming().endTime;
      return isFinite(t) && t > 0;
    }) : [];
    var done = Promise.all(anims.map(function (a) { return a.finished.catch(function () {}); }));
    return Promise.race([done, new Promise(function (r) { setTimeout(r, 1000); })]);
  }

  function setExpanded(st, open) {
    [st.input, st.trigger, st.button].forEach(function (el) {
      if (!el) return;
      if (el.hasAttribute("aria-expanded")) el.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) el.setAttribute("data-popup-open", "");
      else el.removeAttribute("data-popup-open");
    });
  }

  function open(st, where) {
    if (st.root.hasAttribute("data-disabled")) return;
    if (isOpen(st)) return;
    if (openSt && openSt !== st) close(openSt, false);
    openSt = st;
    var c = st.content;
    st.token = {};
    if (typeof c.showPopover === "function" && !c.matches(":popover-open")) c.showPopover();
    c.removeAttribute("data-closed");
    c.setAttribute("data-open", "");
    setExpanded(st, true);
    filter(st);
    place(st);
    if (st.popupInput) C.focus(st.popupInput);
    var list = shownItems(st);
    var sel = values(st).map(function (v) { return itemFor(st, v); }).filter(function (it) { return it && list.indexOf(it) >= 0; })[0];
    if (where === "first") highlight(st, sel || list[0]);
    else if (where === "last") highlight(st, sel || list[list.length - 1]);
    else if (sel) sel.scrollIntoView({ block: "nearest" });
    C.emit(c, "castanet:open", {});
  }

  function close(st, focus) {
    if (!isOpen(st)) return;
    if (openSt === st) openSt = null;
    var c = st.content;
    var token = (st.token = {});
    c.removeAttribute("data-open");
    c.setAttribute("data-closed", "");
    setExpanded(st, false);
    highlight(st, null);
    // Single input: show the selection again (an emptied input clears it).
    if (st.input && !multiple(st) && !st.popupInput) {
      if (!st.input.value && values(st).length) setValues(st, [], true);
      else render(st);
    }
    if (st.popupInput || multiple(st)) {
      if (st.popupInput) st.popupInput.value = "";
      else if (st.input) st.input.value = "";
    }
    waitExit(c).then(function () {
      if (st.token !== token) return;
      if (typeof c.hidePopover === "function" && c.matches(":popover-open")) c.hidePopover();
    });
    if (focus) C.focus(st.popupInput ? st.trigger : st.input);
    C.emit(c, "castanet:close", {});
  }

  // ---- setup

  function setup(root) {
    var content = q(root, '[data-slot="combobox-content"]');
    if (!content) return;
    var inputs = qa(root, "[data-combobox-input]");
    var popupInput = inputs.filter(function (i) { return content.contains(i); })[0] || null;
    var outerInput = inputs.filter(function (i) { return !content.contains(i); })[0] || null;
    var group = outerInput ? outerInput.closest('[data-slot="input-group"]') : null;
    var st = {
      root: root,
      content: content,
      list: q(content, '[data-slot="combobox-list"]'),
      input: outerInput || popupInput,
      popupInput: outerInput ? null : popupInput,
      chips: q(root, '[data-slot="combobox-chips"]'),
      trigger: qa(root, "[data-combobox-trigger]").filter(function (t) { return !content.contains(t); })[0] || null,
      button: group ? q(group, '[data-slot="input-group-button"]') : null,
      clear: q(root, '[data-slot="combobox-clear"]'),
      value: q(root, '[data-slot="combobox-value"]'),
      side: content.getAttribute("data-side") || "bottom",
      align: content.getAttribute("data-align") || "start",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      highlighted: null,
      token: null,
    };
    if (!st.input && !st.trigger) return;
    var lb = st.list || content;
    C.ensureId(lb, "castanet-combobox-list");
    [st.input, st.trigger].forEach(function (el) {
      if (el) el.setAttribute("aria-controls", lb.id);
    });
    items(st).forEach(function (it) { C.ensureId(it, "castanet-combobox-item"); });
    C.nameFrom(lb, st.input || st.trigger);
    qa(content, '[data-slot="combobox-group"]').forEach(function (g) {
      var l = q(g, '[data-slot="combobox-label"]');
      if (l && !g.hasAttribute("aria-labelledby")) g.setAttribute("aria-labelledby", C.ensureId(l, "castanet-combobox-label"));
    });
    if (multiple(st)) lb.setAttribute("aria-multiselectable", "true");
    if (root.hasAttribute("data-disabled")) {
      [st.input, st.trigger, st.button, st.clear].forEach(function (el) { if (el) el.disabled = true; });
      if (group) group.setAttribute("data-disabled", "true");
    }
    // Initial value: hidden inputs; chips rendered server-side also count.
    var vals = values(st);
    if (st.chips && !vals.length) {
      vals = qa(st.chips, '[data-slot="combobox-chip"][data-value]').filter(function (c) { return !c.closest("template"); }).map(function (c) { return c.getAttribute("data-value"); });
      if (vals.length) setValues(st, vals, false);
    }
    render(st);

    var input = st.input;
    if (input) {
      input.addEventListener("input", function () {
        if (!isOpen(st)) open(st);
        filter(st);
        if (st.clear) st.clear.hidden = !values(st).length && !input.value;
        place(st);
      });
      input.addEventListener("keydown", function (e) {
        if (e.isComposing) return;
        var k = e.key;
        if (k === "ArrowDown" || k === "ArrowUp") {
          e.preventDefault();
          if (!isOpen(st)) open(st, k === "ArrowDown" ? "first" : "last");
          else moveHighlight(st, e);
        } else if ((k === "Home" || k === "End") && isOpen(st) && st.highlighted) {
          e.preventDefault();
          moveHighlight(st, e);
        } else if (k === "Enter") {
          if (isOpen(st) && st.highlighted) {
            e.preventDefault();
            choose(st, st.highlighted);
          } else if (isOpen(st)) {
            e.preventDefault();
          }
        } else if (k === "Escape") {
          if (isOpen(st)) {
            e.preventDefault();
            e.stopPropagation();
            close(st, true);
          }
        } else if (k === "Tab") {
          close(st, false);
        } else if (k === "Backspace" && multiple(st) && !input.value) {
          var vals = values(st);
          if (vals.length) {
            vals.pop();
            setValues(st, vals, true);
            place(st);
          }
        }
      });
      if (!st.popupInput) {
        input.addEventListener("click", function () {
          if (!isOpen(st)) open(st);
        });
      }
    }

    if (st.button) {
      st.button.addEventListener("click", function (e) {
        e.preventDefault();
        if (isOpen(st)) close(st, true);
        else {
          open(st);
          C.focus(input);
        }
      });
    }
    if (st.clear) {
      st.clear.addEventListener("click", function (e) {
        e.preventDefault();
        if (input) input.value = "";
        setValues(st, [], true);
        filter(st);
        C.focus(input);
      });
    }
    if (st.trigger) {
      st.trigger.addEventListener("click", function (e) {
        e.preventDefault();
        if (isOpen(st)) close(st, true);
        else open(st, e.detail === 0 ? "first" : null);
      });
      st.trigger.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          open(st, e.key === "ArrowDown" ? "first" : "last");
        }
      });
    }
    if (st.chips) {
      st.chips.addEventListener("click", function (e) {
        var rm = e.target.closest('[data-slot="combobox-chip-remove"]');
        if (rm) {
          e.preventDefault();
          var chip = rm.closest('[data-slot="combobox-chip"]');
          var v = chip && chip.getAttribute("data-value");
          setValues(st, values(st).filter(function (x) { return x !== v; }), true);
          place(st);
          C.focus(input);
          return;
        }
        if (input && e.target === st.chips) C.focus(input);
      });
    }

    content.addEventListener("pointermove", function (e) {
      var it = e.target.closest(ITEM);
      if (!it || C.isDisabled(it) || it === st.highlighted) return;
      highlight(st, it, false);
    });
    content.addEventListener("pointerleave", function () {
      highlight(st, null);
    });
    content.addEventListener("mousedown", function (e) {
      // Keep focus in the input while clicking the list.
      if (!e.target.closest("[data-combobox-input]")) e.preventDefault();
    });
    content.addEventListener("click", function (e) {
      var it = e.target.closest(ITEM);
      if (!it || C.isDisabled(it)) return;
      choose(st, it);
    });
    content.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen(st) && e.target === content) {
        e.preventDefault();
        close(st, true);
      }
    });
    root.addEventListener("focusout", function (e) {
      var to = e.relatedTarget;
      if (!isOpen(st) || (to && (root.contains(to) || content.contains(to)))) return;
      setTimeout(function () {
        var a = document.activeElement;
        if (isOpen(st) && !(a && (root.contains(a) || content.contains(a)))) close(st, false);
      }, 0);
    });
  }

  C.register("combobox", function (root) {
    C.claim(root, '[data-slot="combobox"]', "combobox").forEach(setup);
  });

  document.addEventListener(
    "pointerdown",
    function (e) {
      if (!openSt) return;
      var st = openSt;
      if (st.content.contains(e.target) || st.root.contains(e.target)) return;
      close(st, false);
    },
    true
  );
  var frame = 0;
  function follow(e) {
    if (!openSt) return;
    if (e && e.type === "scroll" && e.target && e.target.nodeType === 1 && openSt.content.contains(e.target)) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(function () { if (openSt) place(openSt); });
  }
  window.addEventListener("resize", follow);
  document.addEventListener("scroll", follow, true);
})(window.Castanet);
