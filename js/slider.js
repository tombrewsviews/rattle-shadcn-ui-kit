/*
 * Slider (port path C). Behaviour modelled on Radix UI's Slider (MIT).
 *
 * Markup (src/slider.rt): [data-slot=slider] root with data-min / data-max / data-step,
 * data-orientation and optional data-inverted / data-disabled; a slider-track holding the
 * slider-range; then one .cn-slider-thumb-wrapper per value holding a [role=slider] thumb
 * (aria-valuenow is the value) and an optional hidden <input> for forms.
 *
 * - Keyboard on a thumb: ←/↓ decrease and →/↑ increase (mirrored for rtl / inverted, as Radix),
 *   Shift+arrow and PageUp/PageDown step ×10, Home → min, End → max.
 * - Pointer: pressing the root moves the closest thumb (or the pressed one) to the pointer,
 *   focuses it and drags it until release.
 * - Several thumbs may pass each other; the values stay sorted and focus follows the moved
 *   value, as in Radix.
 * - Events on the root: `castanet:value-change` ({ value: [..] }) on every change,
 *   `castanet:value-commit` ({ value: [..] }) after a key press or at the end of a drag that
 *   changed the value (as Radix's onValueCommit).
 */
(function (C) {
  "use strict";
  var drag = null; // { root, index } while a pointer drags a thumb

  function num(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }
  function decimals(n) {
    var s = String(n);
    var i = s.indexOf(".");
    return i < 0 ? 0 : s.length - i - 1;
  }
  function cfg(root) {
    var min = num(root.getAttribute("data-min"), 0);
    var max = num(root.getAttribute("data-max"), 100);
    var step = num(root.getAttribute("data-step"), 1);
    if (!(step > 0)) step = 1;
    var vertical = root.getAttribute("data-orientation") === "vertical";
    var inverted = root.hasAttribute("data-inverted");
    var rtl = getComputedStyle(root).direction === "rtl";
    // Radix: horizontal slides from the left unless rtl xor inverted; vertical from the
    // bottom unless inverted.
    var fromStart = vertical ? !inverted : rtl === inverted;
    var start = vertical ? (fromStart ? "bottom" : "top") : fromStart ? "left" : "right";
    return { min: min, max: max, step: step, vertical: vertical, rtl: rtl, inverted: inverted, start: start };
  }
  function thumbs(root) {
    return Array.prototype.filter.call(root.querySelectorAll('[data-slot="slider-thumb"]'), function (t) {
      return t.closest('[data-slot="slider"]') === root;
    });
  }
  function values(root) {
    var c = cfg(root);
    return thumbs(root).map(function (t) {
      return num(t.getAttribute("aria-valuenow"), c.min);
    });
  }
  function percent(c, v) {
    var span = c.max - c.min;
    return span > 0 ? Math.max(0, Math.min(100, ((v - c.min) / span) * 100)) : 0;
  }
  function snap(c, v) {
    var d = decimals(c.step);
    var s = Math.round((v - c.min) / c.step) * c.step + c.min;
    s = Number(s.toFixed(d));
    return Math.max(c.min, Math.min(c.max, s));
  }

  var EDGES = ["left", "right", "top", "bottom"];
  var TRANSFORM = { left: "translateX(-50%)", right: "translateX(50%)", bottom: "translateY(50%)", top: "translateY(-50%)" };
  var OPPOSITE = { left: "right", right: "left", top: "bottom", bottom: "top" };

  /** Positions the range and thumbs for the current values. */
  function layout(root) {
    var c = cfg(root);
    var vals = values(root);
    var ps = vals.map(function (v) {
      return percent(c, v);
    });
    var range = root.querySelector('[data-slot="slider-range"]');
    if (range) {
      var lo = ps.length > 1 ? Math.min.apply(null, ps) : 0;
      var hi = ps.length ? Math.max.apply(null, ps) : 0;
      EDGES.forEach(function (e) {
        range.style.removeProperty(e);
      });
      range.style.setProperty(c.start, lo + "%");
      range.style.setProperty(OPPOSITE[c.start], 100 - hi + "%");
    }
    thumbs(root).forEach(function (t, i) {
      var wrap = t.parentElement;
      if (!wrap || !wrap.classList.contains("cn-slider-thumb-wrapper")) return;
      var size = c.vertical ? t.offsetHeight : t.offsetWidth;
      var half = (size || 16) / 2;
      var p = ps[i] || 0;
      var offset = half - (p * half) / 50; // Radix getThumbInBoundsOffset: stay inside the track
      EDGES.forEach(function (e) {
        wrap.style.removeProperty(e);
      });
      wrap.style.transform = TRANSFORM[c.start];
      wrap.style.setProperty(c.start, "calc(" + p + "% + " + offset + "px)");
    });
  }

  /** Sets value `index` to `v` (snapped); keeps values sorted; returns the new index of v. */
  function update(root, index, v) {
    var c = cfg(root);
    var ts = thumbs(root);
    var vals = values(root);
    var next = snap(c, v);
    if (vals[index] === next) return index;
    changed = true;
    vals[index] = next;
    var sorted = vals.slice().sort(function (a, b) {
      return a - b;
    });
    // The moved value's new index; with equal values, the one nearest the thumb's old index.
    var at = -1;
    sorted.forEach(function (x, i) {
      if (x === next && (at < 0 || Math.abs(i - index) < Math.abs(at - index))) at = i;
    });
    ts.forEach(function (t, i) {
      var s = String(sorted[i]);
      t.setAttribute("aria-valuenow", s);
      var input = t.parentElement && t.parentElement.querySelector('input[type="hidden"]');
      if (input && input.value !== s) {
        input.value = s;
        // As Radix's BubbleInput: let form listeners see the change.
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    layout(root);
    if (ts[at] && document.activeElement !== ts[at]) ts[at].focus();
    C.emit(root, "castanet:value-change", { value: sorted });
    return at;
  }

  var changed = false; // a value changed since the last commit

  function commit(root) {
    if (!changed) return;
    changed = false;
    C.emit(root, "castanet:value-commit", { value: values(root) });
  }

  function disabled(root) {
    return root.hasAttribute("data-disabled");
  }

  C.register("slider", function (root) {
    C.claim(root, '[data-slot="slider"]', "slider").forEach(function (el) {
      layout(el); // rtl and the measured thumb size can differ from the server's guess
    });
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('[data-slot="slider-thumb"]')) return;
    var root = t.closest('[data-slot="slider"]');
    if (!root || disabled(root)) return;
    var c = cfg(root);
    var index = thumbs(root).indexOf(t);
    var v = values(root)[index];
    var key = e.key;
    var arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    var mult = key === "PageUp" || key === "PageDown" || (e.shiftKey && arrows.indexOf(key) >= 0) ? 10 : 1;
    // Radix BACK_KEYS per slide direction: these decrease, the other arrows increase.
    var back;
    if (c.vertical) back = c.start === "bottom" ? ["ArrowDown", "ArrowLeft"] : ["ArrowUp", "ArrowLeft"];
    else back = c.start === "left" ? ["ArrowLeft", "ArrowDown"] : ["ArrowRight", "ArrowDown"];
    var next;
    if (key === "Home") next = c.min;
    else if (key === "End") next = c.max;
    else if (key === "PageDown") next = v - c.step * mult;
    else if (key === "PageUp") next = v + c.step * mult;
    else if (arrows.indexOf(key) >= 0) next = back.indexOf(key) >= 0 ? v - c.step * mult : v + c.step * mult;
    else return;
    e.preventDefault();
    update(root, index, next);
    commit(root);
  });

  function valueAt(root, e) {
    var c = cfg(root);
    var r = root.getBoundingClientRect();
    var ratio;
    if (c.vertical) ratio = r.height ? (e.clientY - r.top) / r.height : 0;
    else ratio = r.width ? (e.clientX - r.left) / r.width : 0;
    ratio = Math.max(0, Math.min(1, ratio));
    // Sliding from left / top: the ratio grows with the value; from right / bottom: it shrinks.
    var grows = c.start === "left" || c.start === "top";
    return c.min + (grows ? ratio : 1 - ratio) * (c.max - c.min);
  }

  document.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    var root = e.target && e.target.closest && e.target.closest('[data-slot="slider"]');
    if (!root || disabled(root)) return;
    e.preventDefault(); // no text selection; focus is moved to the thumb below
    var ts = thumbs(root);
    var v = valueAt(root, e);
    var index = ts.indexOf(e.target.closest('[data-slot="slider-thumb"]'));
    if (index < 0) {
      // Radix getClosestValueIndex.
      var vals = values(root);
      var best = Infinity;
      vals.forEach(function (x, i) {
        var d = Math.abs(x - v);
        if (d < best) {
          best = d;
          index = i;
        }
      });
    }
    if (index < 0) return;
    drag = { root: root, index: update(root, index, v) };
    if (ts[drag.index]) ts[drag.index].focus();
    try {
      root.setPointerCapture(e.pointerId);
    } catch (err) {
      /* synthetic events have no active pointer */
    }
  });

  document.addEventListener("pointermove", function (e) {
    if (drag) drag.index = update(drag.root, drag.index, valueAt(drag.root, e));
  });

  function end(e) {
    if (!drag) return;
    var root = drag.root;
    drag = null;
    try {
      root.releasePointerCapture(e.pointerId);
    } catch (err) {
      /* not captured */
    }
    commit(root);
  }
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
})(window.Castanet);
