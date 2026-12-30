/*
 * Chart tooltip (port path D substitute). Behaviour modelled on recharts' Tooltip (MIT) with
 * its accessibility layer: the server renders the charts (src/chart.rt); this script shows the
 * tooltip.
 *
 * Markup: [data-castanet-chart] wrapper (tabindex=0, data-count, data-scale="band"|"point")
 * holding the .cn-chart-plot SVG, cursors and active dots with data-index (hidden), a
 * .cn-chart-tooltip-wrapper and one <template data-chart-tooltip="i"> per category.
 *
 * - Pointer: moving over the plot shows the category under it: its cursor (a muted band for
 *   bars, a line for line/area charts), the active dots, and its tooltip 10px right of and below
 *   the pointer (flipped left / up near the edges). Leaving hides it.
 * - Keyboard (focus the chart): ← → move between categories, Home / End jump to the first /
 *   last, Esc hides the tooltip; it also hides on blur.
 * - Event: castanet:value-change { index } on the wrapper when the active category changes
 *   (index -1 when hidden).
 */
(function (C) {
  "use strict";
  var OFFSET = 10;

  function setup(w) {
    var plot = w.querySelector(".cn-chart-plot");
    var tip = w.querySelector(".cn-chart-tooltip-wrapper");
    if (!plot || !tip) return;
    var st = { w: w, plot: plot, tip: tip, n: parseInt(w.getAttribute("data-count"), 10) || 0, band: w.getAttribute("data-scale") === "band", index: -1 };

    w.addEventListener("pointermove", function (e) {
      var r = plot.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        hide(st);
        return;
      }
      var wr = w.getBoundingClientRect();
      show(st, indexAt(st, e.clientX), e.clientX - wr.left, e.clientY - wr.top);
    });
    w.addEventListener("pointerleave", function () { hide(st); });
    w.addEventListener("blur", function () { hide(st); });
    w.addEventListener("keydown", function (e) {
      if (!st.n) return;
      var i = st.index;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") i = i < 0 ? 0 : Math.min(st.n - 1, i + 1);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = i < 0 ? st.n - 1 : Math.max(0, i - 1);
      else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = st.n - 1;
      else if (e.key === "Escape") {
        if (st.index >= 0) e.preventDefault();
        hide(st);
        return;
      } else return;
      e.preventDefault();
      var pr = plot.getBoundingClientRect();
      var wr = w.getBoundingClientRect();
      show(st, i, centerOf(st, i) * pr.width + pr.left - wr.left, pr.top - wr.top + pr.height / 3);
    });
  }

  function centerOf(st, i) {
    if (st.band) return (i + 0.5) / st.n;
    return st.n > 1 ? i / (st.n - 1) : 0.5;
  }

  function indexAt(st, clientX) {
    var r = st.plot.getBoundingClientRect();
    var f = r.width ? (clientX - r.left) / r.width : 0;
    var i = st.band ? Math.floor(f * st.n) : Math.round(f * (st.n - 1));
    return Math.max(0, Math.min(st.n - 1, i));
  }

  function mark(st, i) {
    var els = st.w.querySelectorAll(".recharts-tooltip-cursor[data-index], .recharts-active-dot[data-index]");
    for (var k = 0; k < els.length; k++) {
      els[k].setAttribute("visibility", els[k].getAttribute("data-index") === String(i) ? "visible" : "hidden");
    }
  }

  function show(st, i, x, y) {
    if (i < 0 || i >= st.n) return hide(st);
    var tip = st.tip;
    var first = tip.hidden;
    if (i !== st.index) {
      var tpl = st.w.querySelector('template[data-chart-tooltip="' + i + '"]');
      while (tip.firstChild) tip.removeChild(tip.firstChild);
      if (tpl) tip.appendChild(tpl.content.cloneNode(true));
      mark(st, i);
      st.index = i;
      st.w.setAttribute("data-active-index", String(i));
      C.emit(st.w, "castanet:value-change", { index: i });
    }
    if (!tip.firstChild) return;
    tip.hidden = false;
    if (first) tip.setAttribute("data-instant", "");
    var ww = st.w.clientWidth;
    var wh = st.w.clientHeight;
    var tw = tip.offsetWidth;
    var th = tip.offsetHeight;
    var left = x + OFFSET;
    if (left + tw > ww) left = Math.max(0, x - OFFSET - tw);
    var top = y + OFFSET;
    if (top + th > wh) top = Math.max(0, y - OFFSET - th);
    tip.style.transform = "translate(" + Math.round(left) + "px, " + Math.round(top) + "px)";
    if (first) {
      void tip.offsetWidth; // apply the first position without the transition
      tip.removeAttribute("data-instant");
    }
  }

  function hide(st) {
    if (st.index < 0 && st.tip.hidden) return;
    st.tip.hidden = true;
    mark(st, -1);
    var was = st.index;
    st.index = -1;
    st.w.removeAttribute("data-active-index");
    if (was >= 0) C.emit(st.w, "castanet:value-change", { index: -1 });
  }

  C.register("chart", function (root) {
    C.claim(root, "[data-castanet-chart]", "chart").forEach(setup);
  });
})(window.Castanet);
