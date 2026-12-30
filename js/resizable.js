/*
 * Resizable (port path C). Behaviour modelled on react-resizable-panels (MIT) and the WAI-ARIA
 * window splitter pattern.
 * Markup (src/resizable.rt): [data-slot=resizable-panel-group][aria-orientation] whose direct
 * children are [data-slot=resizable-panel] (data-default-size / data-min-size / data-max-size /
 * data-collapsible / data-collapsed-size, all percentages) and [data-slot=resizable-handle]
 * (role=separator) between them. A panel's size is its flex-grow.
 * - Pointer: drag a handle to resize the panels on either side (clamped to their min/max; a
 *   collapsible panel dragged below half its min size snaps to its collapsed size).
 * - Keyboard on a focused handle: ← → (side-by-side panels) or ↑ ↓ (stacked) resize by 10%,
 *   Home / End set the panel before the handle to its min / max, Enter collapses or restores
 *   it when it is collapsible.
 * - The handle's aria-valuenow / -valuemin / -valuemax describe the panel before it.
 * Event (bubbling, on the group): castanet:value-change, detail.layout (array of percentages).
 * API: Castanet.resizable(group) → { getLayout(), setLayout(array) }.
 */
(function (C) {
  "use strict";
  var STEP = 10;
  var groups = new WeakMap();

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }
  function round(v) {
    return Math.round(v * 1000) / 1000;
  }
  function kids(group, slot) {
    return Array.prototype.filter.call(group.children, function (c) {
      return c.getAttribute("data-slot") === slot;
    });
  }
  function horizontal(group) {
    return (group.getAttribute("aria-orientation") || group.getAttribute("data-orientation")) !== "vertical";
  }

  function setup(group) {
    var panels = kids(group, "resizable-panel").map(function (el) {
      return {
        el: el,
        def: el.hasAttribute("data-default-size") ? num(el.getAttribute("data-default-size"), null) : null,
        min: num(el.getAttribute("data-min-size"), 0),
        max: num(el.getAttribute("data-max-size"), 100),
        collapsible: el.hasAttribute("data-collapsible"),
        collapsed: num(el.getAttribute("data-collapsed-size"), 0),
        restore: null,
      };
    });
    var given = 0;
    var free = 0;
    panels.forEach(function (p) {
      if (p.def === null) free++;
      else given += p.def;
    });
    var share = free ? Math.max(0, 100 - given) / free : 0;
    var layout = panels.map(function (p) {
      return p.def === null ? share : p.def;
    });
    var total = layout.reduce(function (a, b) { return a + b; }, 0) || 1;
    layout = layout.map(function (v) { return (v * 100) / total; });
    var st = { group: group, panels: panels, handles: kids(group, "resizable-handle"), layout: layout };
    groups.set(group, st);
    var handleOrientation = horizontal(group) ? "vertical" : "horizontal";
    st.handles.forEach(function (h) {
      h.setAttribute("aria-orientation", handleOrientation);
    });
    apply(st);
    return st;
  }

  function stateOf(group) {
    return groups.get(group) || setup(group);
  }

  function apply(st) {
    st.panels.forEach(function (p, i) {
      var v = round(st.layout[i]);
      p.el.style.flexGrow = String(v);
      p.el.setAttribute("data-panel-size", String(v));
    });
    st.handles.forEach(function (h, i) {
      var p = st.panels[i];
      if (!p) return;
      h.setAttribute("aria-controls", C.ensureId(p.el, "resizable-panel"));
      h.setAttribute("aria-valuenow", String(Math.round(st.layout[i])));
      h.setAttribute("aria-valuemin", String(Math.round(p.collapsible ? p.collapsed : p.min)));
      h.setAttribute("aria-valuemax", String(Math.round(p.max)));
    });
  }

  function clampPanel(p, size) {
    if (p.collapsible && size < p.min) return size < (p.min + p.collapsed) / 2 ? p.collapsed : p.min;
    return Math.min(p.max, Math.max(p.min, size));
  }

  /** The layout after moving handle `i` by `delta` percent, starting from `base`. */
  function resized(st, base, i, delta) {
    var a = st.panels[i];
    var b = st.panels[i + 1];
    if (!a || !b) return base;
    var pair = base[i] + base[i + 1];
    var d1 = clampPanel(a, base[i] + delta) - base[i];
    var d2 = base[i + 1] - clampPanel(b, base[i + 1] - delta);
    var d = Math.abs(d1) < Math.abs(d2) ? d1 : d2;
    if ((d1 > 0) !== (d2 > 0)) d = 0;
    var next = base.slice();
    next[i] = base[i] + d;
    next[i + 1] = pair - next[i];
    // The smaller move may leave a snapping (collapsible) panel between its collapsed and min size.
    if (Math.abs(clampPanel(a, next[i]) - next[i]) > 1e-6 || Math.abs(clampPanel(b, next[i + 1]) - next[i + 1]) > 1e-6) return base;
    return next;
  }

  function commit(st, layout) {
    var changed = layout.some(function (v, k) { return Math.abs(v - st.layout[k]) > 1e-6; });
    st.layout = layout;
    apply(st);
    if (changed) C.emit(st.group, "castanet:value-change", { layout: layout.map(round) });
  }

  C.resizable = function (group) {
    var st = stateOf(group);
    return {
      getLayout: function () { return st.layout.map(round); },
      setLayout: function (layout) {
        if (!layout || layout.length !== st.panels.length) return;
        commit(st, layout.map(function (v, k) { return clampPanel(st.panels[k], num(v, 0)); }));
      },
    };
  };

  C.register("resizable", function (root) {
    C.claim(root, '[data-slot="resizable-panel-group"]', "resizable").forEach(setup);
  });

  function handleInfo(h) {
    var group = h.parentElement;
    if (!group || group.getAttribute("data-slot") !== "resizable-panel-group") return null;
    var st = stateOf(group);
    var i = st.handles.indexOf(h);
    return i < 0 ? null : { st: st, i: i };
  }

  document.addEventListener("pointerdown", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (!h || e.button !== 0 || C.isDisabled(h)) return;
    var info = handleInfo(h);
    if (!info) return;
    e.preventDefault();
    var st = info.st;
    var horiz = horizontal(st.group);
    var px = st.panels.reduce(function (sum, p) {
      var r = p.el.getBoundingClientRect();
      return sum + (horiz ? r.width : r.height);
    }, 0) || 1;
    var start = horiz ? e.clientX : e.clientY;
    var base = st.layout.slice();
    h.setAttribute("data-resize-handle-state", "drag");
    C.focus(h);
    try {
      h.setPointerCapture(e.pointerId);
    } catch (err) {
      /* synthetic events have no active pointer */
    }
    function move(ev) {
      var delta = (((horiz ? ev.clientX : ev.clientY) - start) / px) * 100;
      var next = resized(st, base, info.i, delta);
      st.layout = next;
      apply(st);
    }
    function up() {
      h.removeEventListener("pointermove", move);
      h.removeEventListener("pointerup", up);
      h.removeEventListener("pointercancel", up);
      h.setAttribute("data-resize-handle-state", "inactive");
      var final = st.layout;
      st.layout = base;
      commit(st, final);
    }
    h.addEventListener("pointermove", move);
    h.addEventListener("pointerup", up);
    h.addEventListener("pointercancel", up);
  });

  document.addEventListener("keydown", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (!h || C.isDisabled(h) || e.altKey || e.ctrlKey || e.metaKey) return;
    var info = handleInfo(h);
    if (!info) return;
    var st = info.st;
    var i = info.i;
    var p = st.panels[i];
    var horiz = horizontal(st.group);
    var cur = st.layout[i];
    var delta = null;
    if (e.key === (horiz ? "ArrowLeft" : "ArrowUp")) delta = -STEP;
    else if (e.key === (horiz ? "ArrowRight" : "ArrowDown")) delta = STEP;
    else if (e.key === "Home") delta = (p.collapsible ? p.collapsed : p.min) - cur;
    else if (e.key === "End") delta = p.max - cur;
    else if (e.key === "Enter" && p.collapsible) {
      if (Math.abs(cur - p.collapsed) < 1e-6) {
        delta = (p.restore !== null ? p.restore : Math.max(p.min, p.def || p.min)) - cur;
      } else {
        p.restore = cur;
        delta = p.collapsed - cur;
      }
    }
    if (delta === null) return;
    e.preventDefault();
    var next = resized(st, st.layout, i, delta);
    commit(st, next);
  });

  document.addEventListener("pointerover", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (h && h.getAttribute("data-resize-handle-state") === "inactive" && !C.isDisabled(h)) h.setAttribute("data-resize-handle-state", "hover");
  });
  document.addEventListener("pointerout", function (e) {
    var h = e.target.closest && e.target.closest('[data-slot="resizable-handle"]');
    if (h && h.getAttribute("data-resize-handle-state") === "hover") h.setAttribute("data-resize-handle-state", "inactive");
  });
})(window.Castanet);
