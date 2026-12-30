/*
 * Select (port path C). Behaviour modelled on Radix UI's Select (MIT).
 *
 * Markup (src/select.rt): a [data-slot=select] root (data-value, data-disabled, data-required)
 * holding a [data-slot=select-trigger] button (role=combobox) with a [data-slot=select-value],
 * a [data-slot=select-content] popover (role=listbox, data-position item-aligned|popper, side,
 * align, offsets) with [data-slot=select-item] options (data-value), and an optional hidden
 * [data-slot=select-input] that carries the value for forms.
 *
 * - Trigger: pointer down (mouse) or click opens; Enter / Space / ↓ / ↑ open; typing while closed
 *   selects the matching item without opening (typeahead).
 * - Open: focus goes to the selected item (else the first); ↑ ↓ Home End move (no wrap), typeahead,
 *   Enter / Space / click select and close; Esc, Tab (blocked), pointer down outside, window blur
 *   or resize close. Focus returns to the trigger. Hovering an item focuses it; press on the
 *   trigger, drag and release over an item selects it (as Radix).
 * - Item-aligned: the selected item is placed over the trigger, its text over the value; popper:
 *   Castanet.position below/above the trigger. Scroll buttons show while the list can scroll that
 *   way and scroll it on hover.
 */
(function (C) {
  "use strict";
  var PREFIX = "radix-select-content";
  var PAD = 10;
  var roots = new WeakMap(); // root -> state
  var current = null; // open state

  function q(el, slot) {
    return el.querySelector('[data-slot="' + slot + '"]');
  }
  function allItems(st) {
    return Array.prototype.slice.call(st.content.querySelectorAll('[data-slot="select-item"]'));
  }
  function enabledItems(st) {
    return allItems(st).filter(function (it) { return !C.isDisabled(it); });
  }
  function textOf(item) {
    var t = item.getAttribute("data-text-value");
    if (t) return t.trim();
    var span = q(item, "select-item-text");
    return ((span || item).textContent || "").trim();
  }
  function selectedOf(st) {
    return st.content.querySelector('[data-slot="select-item"][aria-selected="true"]');
  }
  function isOpen(st) {
    return st.content.getAttribute("data-state") === "open";
  }
  function disabled(st) {
    return st.root.hasAttribute("data-disabled") || st.trigger.disabled;
  }

  function show(st, item) {
    allItems(st).forEach(function (it) {
      var on = it === item;
      it.setAttribute("aria-selected", on ? "true" : "false");
      it.setAttribute("data-state", on ? "checked" : "unchecked");
    });
    var value = item ? item.getAttribute("data-value") || "" : "";
    if (st.value) {
      if (item) {
        var span = q(item, "select-item-text");
        if (span) st.value.innerHTML = span.innerHTML;
        else st.value.textContent = textOf(item);
      } else {
        st.value.textContent = st.value.getAttribute("data-placeholder-text") || "";
      }
    }
    if (item) st.trigger.removeAttribute("data-placeholder");
    else st.trigger.setAttribute("data-placeholder", "");
    if (st.input) st.input.value = value;
    st.root.setAttribute("data-value", value);
    return value;
  }

  function choose(st, item) {
    if (!item || C.isDisabled(item)) return;
    var before = st.root.getAttribute("data-value");
    var value = show(st, item);
    if (st.trigger.getAttribute("aria-invalid") === "true" && st.root.hasAttribute("data-required")) {
      st.trigger.removeAttribute("aria-invalid");
    }
    if (value !== before) {
      if (st.input) st.input.dispatchEvent(new Event("change", { bubbles: true }));
      C.emit(st.root, "castanet:value-change", { value: value, text: textOf(item) });
    }
  }

  function updateScrollButtons(st) {
    var v = st.viewport;
    var up = v.scrollTop > 0;
    var down = Math.ceil(v.scrollTop + v.clientHeight) < v.scrollHeight;
    if (st.up) st.up.hidden = !up;
    if (st.down) st.down.hidden = !down;
  }

  function placeItemAligned(st) {
    var content = st.content;
    var style = content.style;
    var vw = document.documentElement.clientWidth;
    var vh = document.documentElement.clientHeight;
    var t = st.trigger.getBoundingClientRect();
    var item = selectedOf(st) || enabledItems(st)[0];
    content.removeAttribute("data-side");
    style.position = "fixed";
    style.left = "0px";
    style.top = "0px";
    style.height = "";
    style.setProperty("--" + PREFIX + "-available-height", Math.max(0, vh - 2 * PAD) + "px");
    st.viewport.scrollTop = 0;
    if (st.up) st.up.hidden = true;
    if (st.down) st.down.hidden = true;

    // Measured with offsets, not rects: the opening zoom-in animation scales the content.
    // Horizontal: the item text starts where the value text starts.
    var vp = st.viewport;
    var vr = (st.value || st.trigger).getBoundingClientRect();
    var textEl = item ? q(item, "select-item-text") || item : null;
    var textOffset = textEl ? content.clientLeft + vp.offsetLeft + offsetIn(textEl, vp, "offsetLeft") : 0;
    var left = vr.left - textOffset;
    style.minWidth = Math.round(t.width + (t.left - left)) + "px";
    var w = content.offsetWidth;
    left = Math.min(Math.max(left, PAD), Math.max(PAD, vw - PAD - w));

    // Vertical: centre the item on the trigger, scrolling the list when it would go off-screen.
    var h = content.offsetHeight;
    var top;
    var centre = function () {
      return content.clientTop + vp.offsetTop + offsetIn(item, vp, "offsetTop") - vp.scrollTop + item.offsetHeight / 2;
    };
    if (item) {
      top = t.top + t.height / 2 - centre();
      // Scroll the list instead; the up button may then take room above the items, so measure again.
      for (var i = 0; i < 3 && top < PAD - 0.5; i++) {
        vp.scrollTop += PAD - top;
        updateScrollButtons(st);
        top = t.top + t.height / 2 - centre();
      }
      top = Math.max(PAD, top);
    } else {
      top = t.top;
    }
    h = content.offsetHeight;
    var below = vh - PAD - top;
    if (h > below) {
      // Too tall below the aligned position: shrink the list (it scrolls) while the item still fits,
      // as Radix does; otherwise move it up.
      if (item && below >= centre() + item.offsetHeight / 2 + 8) style.height = Math.floor(below) + "px";
      else top = Math.max(PAD, vh - PAD - h);
    }
    style.left = Math.round(left) + "px";
    style.top = Math.round(top) + "px";
    style.setProperty("--" + PREFIX + "-transform-origin", Math.round(t.left + t.width / 2 - left) + "px " + Math.round(t.top + t.height / 2 - top) + "px");
    updateScrollButtons(st);
  }

  // Offset of `el` inside `ancestor` (an offsetParent on its chain), along "offsetTop"/"offsetLeft".
  function offsetIn(el, ancestor, prop) {
    var n = 0;
    while (el && el !== ancestor) {
      n += el[prop];
      el = el.offsetParent;
    }
    return n;
  }

  function place(st) {
    var t = st.trigger.getBoundingClientRect();
    st.content.style.setProperty("--radix-select-trigger-width", t.width + "px");
    st.content.style.setProperty("--radix-select-trigger-height", t.height + "px");
    if (st.content.getAttribute("data-position") === "popper") {
      C.position(st.content, st.trigger, {
        side: st.side,
        align: st.align,
        sideOffset: st.sideOffset,
        alignOffset: st.alignOffset,
        prefix: PREFIX,
      });
      updateScrollButtons(st);
    } else {
      placeItemAligned(st);
    }
  }

  function focusItem(st, item) {
    if (!item) {
      C.focus(st.content);
      return;
    }
    C.focus(item);
    item.scrollIntoView({ block: "nearest" });
  }

  function open(st, where) {
    if (disabled(st) || isOpen(st)) return;
    if (current && current !== st) close(current, false);
    current = st;
    var c = st.content;
    if (typeof c.showPopover === "function") {
      if (!c.matches(":popover-open")) c.showPopover();
    } else {
      c.hidden = false;
    }
    st.trigger.setAttribute("aria-expanded", "true");
    C.setState(c, "open", [st.trigger]);
    place(st);
    var items = enabledItems(st);
    var sel = selectedOf(st);
    var target = sel && !C.isDisabled(sel) ? sel : where === "last" ? items[items.length - 1] : items[0];
    focusItem(st, target);
    updateScrollButtons(st);
    C.emit(c, "castanet:open", { trigger: st.trigger });
  }

  function close(st, focusTrigger) {
    if (!isOpen(st)) return;
    if (current === st) current = null;
    stopScroll(st);
    st.down0 = null;
    st.trigger.setAttribute("aria-expanded", "false");
    var c = st.content;
    C.setState(c, "closed", [st.trigger]).then(function (still) {
      if (!still) return;
      if (typeof c.hidePopover === "function") {
        if (c.matches(":popover-open")) c.hidePopover();
      } else {
        c.hidden = true;
      }
    });
    if (focusTrigger !== false) C.focus(st.trigger);
    C.emit(c, "castanet:close", { trigger: st.trigger });
  }

  function stopScroll(st) {
    clearInterval(st.scrollTimer);
    st.scrollTimer = 0;
  }
  function startScroll(st, dir) {
    stopScroll(st);
    st.scrollTimer = setInterval(function () {
      var first = enabledItems(st)[0];
      st.viewport.scrollTop += dir * (first ? first.offsetHeight : 32);
      updateScrollButtons(st);
      if ((dir < 0 && st.up && st.up.hidden) || (dir > 0 && st.down && st.down.hidden)) stopScroll(st);
    }, 50);
  }

  function setup(root) {
    var trigger = q(root, "select-trigger");
    var content = q(root, "select-content");
    if (!trigger || !content) return;
    var st = {
      root: root,
      trigger: trigger,
      content: content,
      value: q(trigger, "select-value"),
      viewport: q(content, "select-viewport") || content,
      up: q(content, "select-scroll-up-button"),
      down: q(content, "select-scroll-down-button"),
      input: q(root, "select-input"),
      side: content.getAttribute("data-side") || "bottom",
      align: content.getAttribute("data-align") || "center",
      sideOffset: parseFloat(content.getAttribute("data-side-offset")) || 0,
      alignOffset: parseFloat(content.getAttribute("data-align-offset")) || 0,
      typeahead: C.typeahead(textOf),
      scrollTimer: 0,
      down0: null,
    };
    roots.set(root, st);
    C.ensureId(content, "castanet-select-content");
    trigger.setAttribute("aria-controls", content.id);
    C.nameFrom(content, trigger);
    if (root.hasAttribute("data-required")) trigger.setAttribute("aria-required", "true");
    if (root.hasAttribute("data-disabled")) trigger.disabled = true;
    Array.prototype.forEach.call(content.querySelectorAll('[data-slot="select-group"]'), function (g) {
      var label = q(g, "select-label");
      if (label && !g.hasAttribute("aria-labelledby")) g.setAttribute("aria-labelledby", C.ensureId(label, "castanet-select-label"));
    });

    // Initial value: Select::value, else an Item marked selected.
    var initial = null;
    if (root.hasAttribute("data-value")) {
      var v = root.getAttribute("data-value");
      initial = allItems(st).filter(function (it) { return it.getAttribute("data-value") === v; })[0] || null;
    } else {
      initial = selectedOf(st);
    }
    show(st, initial);

    trigger.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0 || disabled(st)) return;
      e.preventDefault();
      if (isOpen(st)) {
        close(st);
        return;
      }
      st.down0 = { x: e.clientX, y: e.clientY };
      open(st);
    });
    trigger.addEventListener("click", function (e) {
      // Touch, pen, keyboard-synthesised and assistive-technology clicks (mouse opens on pointerdown).
      if (e.pointerType === "mouse" && e.detail > 0) return;
      if (!isOpen(st)) open(st);
    });
    trigger.addEventListener("keydown", function (e) {
      if (disabled(st)) return;
      if (!isOpen(st) && e.key.length === 1 && e.key !== " ") {
        var items = enabledItems(st);
        var hit = st.typeahead(e, items, selectedOf(st));
        if (hit) choose(st, hit);
        return;
      }
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        open(st, e.key === "ArrowUp" ? "last" : "first");
      }
    });

    content.addEventListener("keydown", function (e) {
      var items = enabledItems(st);
      var cur = document.activeElement && document.activeElement.matches('[data-slot="select-item"]') ? document.activeElement : null;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(st);
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        return;
      }
      if (e.key === "Enter" || (e.key === " " && !st.typing)) {
        e.preventDefault();
        if (cur) {
          choose(st, cur);
          close(st);
        }
        return;
      }
      var next = C.roving(e, items, cur, { orientation: "vertical", loop: false });
      if (!next) {
        next = st.typeahead(e, items, cur);
        if (next) {
          st.typing = true;
          clearTimeout(st.typingTimer);
          st.typingTimer = setTimeout(function () { st.typing = false; }, 1000);
        }
      }
      if (next) next.scrollIntoView({ block: "nearest" });
    });
    // Radix marks the focused item data-highlighted (app class strings may select on it).
    content.addEventListener("focusin", function (e) {
      var item = e.target.closest && e.target.closest('[data-slot="select-item"]');
      if (item) item.setAttribute("data-highlighted", "");
    });
    content.addEventListener("focusout", function (e) {
      var item = e.target.closest && e.target.closest('[data-slot="select-item"]');
      if (item) item.removeAttribute("data-highlighted");
    });
    content.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var item = e.target.closest('[data-slot="select-item"]');
      if (!item || C.isDisabled(item)) return;
      if (document.activeElement !== item) C.focus(item);
    });
    content.addEventListener("pointerout", function (e) {
      var item = e.target.closest && e.target.closest('[data-slot="select-item"]');
      if (!item || (e.relatedTarget && item.contains(e.relatedTarget))) return;
      if (document.activeElement === item && isOpen(st)) C.focus(content);
    });
    content.addEventListener("pointerup", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      var item = e.target.closest('[data-slot="select-item"]');
      var d = st.down0;
      st.down0 = null;
      // Releasing the press that opened the list right where it started selects nothing.
      if (!item || (d && Math.abs(e.clientX - d.x) < 10 && Math.abs(e.clientY - d.y) < 10)) return;
      if (C.isDisabled(item)) return;
      choose(st, item);
      close(st);
    });
    content.addEventListener("click", function (e) {
      if (e.pointerType === "mouse" && e.detail > 0) return; // handled on pointerup
      var item = e.target.closest('[data-slot="select-item"]');
      if (!item || C.isDisabled(item)) return;
      choose(st, item);
      close(st);
    });
    st.viewport.addEventListener("scroll", function () { updateScrollButtons(st); });
    [[st.up, -1], [st.down, 1]].forEach(function (pair) {
      var btn = pair[0];
      if (!btn) return;
      btn.addEventListener("pointerenter", function () { startScroll(st, pair[1]); });
      btn.addEventListener("pointerleave", function () { stopScroll(st); });
    });

    var form = (st.input && st.input.form) || root.closest("form");
    if (form && root.hasAttribute("data-required")) {
      form.addEventListener("submit", function (e) {
        if (st.root.getAttribute("data-value")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        trigger.setAttribute("aria-invalid", "true");
        C.focus(trigger);
      }, true);
    }
  }

  C.register("select", function (root) {
    C.claim(root, '[data-slot="select"]', "select").forEach(setup);
  });

  document.addEventListener(
    "pointerdown",
    function (e) {
      if (!current) return;
      if (current.content.contains(e.target) || current.trigger.contains(e.target)) return;
      close(current);
    },
    true
  );
  window.addEventListener("resize", function () { if (current) close(current, false); });
  window.addEventListener("blur", function () { if (current) close(current, false); });
})(window.Castanet);
