/*
 * Sonner (port path C): toasts. Behaviour and markup reimplemented from the `sonner` library by
 * Emil Kowalski (MIT), which shadcn's Toaster wraps.
 *
 * Markup (src/sonner.rt): <section data-castanet-toaster aria-live="polite"> holding
 * <ol data-sonner-toaster data-y-position data-x-position data-expand data-rich-colors
 * data-close-button data-invert data-visible-toasts data-duration data-gap data-offset> and
 * <template data-sonner-icon="success|info|warning|error|loading|close"> icons.
 *
 * API (as sonner's toast()):
 *   Castanet.toast(title, opts) → id; .success / .info / .warning / .error / .loading / .message
 *   Castanet.toast.promise(promise | fn, { loading, success, error, description }) → id
 *   Castanet.toast.dismiss(id?)  (all toasts without an id)
 *   opts: description, type, id (replace the toast with that id), duration (ms or Infinity),
 *         action { label, onClick(event), href }, cancel { label, onClick(event) }, closeButton,
 *         richColors, invert, dismissible, important, onDismiss(t), onAutoClose(t), className.
 * Declarative: a click on [data-castanet-toast="Title"] shows a toast from its data-toast-*
 * attributes (type, description, action, action-href, cancel, duration, close-button,
 * dismissible, important, id); <template data-castanet-flash data-toast-title …> shows one on load.
 *
 * Behaviour (sonner): the newest toast is in front; older ones stack behind it, scaled down,
 * and the stack expands while hovered (or focused, here) or with data-expand="true". Timers pause
 * while expanded, while a pointer is down and while the tab is hidden. Swipe towards the edge
 * dismisses; Alt+T focuses (and expands) the toasts; Esc collapses them again. The action button
 * closes the toast unless its click is cancelled; the cancel button closes it.
 * Events (bubbling from the toast, or from the trigger that made it): castanet:toast-action
 * (cancelable), castanet:toast-cancel, castanet:toast-dismiss { id, reason }.
 */
(function (C) {
  "use strict";
  var TIME_BEFORE_UNMOUNT = 200;
  var SWIPE_THRESHOLD = 45;
  var WIDTH = 356;
  var toasters = [];
  var count = 0;

  // ------------------------------------------------------------------ toaster

  function keyboardFocusIn(ol) {
    var a = document.activeElement;
    return !!a && ol.contains(a) && a.matches(":focus-visible");
  }

  function flag(el, name) {
    return el.getAttribute(name) === "true";
  }

  function setupToaster(section) {
    var ol = section.querySelector("[data-sonner-toaster]");
    if (!ol) return null;
    var icons = {};
    Array.prototype.forEach.call(section.querySelectorAll("template[data-sonner-icon]"), function (t) {
      icons[t.getAttribute("data-sonner-icon")] = t;
    });
    var st = {
      section: section,
      ol: ol,
      icons: icons,
      toasts: [],
      expanded: false,
      interacting: false,
      lastFocused: null,
      cfg: {
        expand: flag(ol, "data-expand"),
        richColors: flag(ol, "data-rich-colors"),
        closeButton: flag(ol, "data-close-button"),
        invert: flag(ol, "data-invert"),
        visible: parseInt(ol.getAttribute("data-visible-toasts"), 10) || 3,
        duration: parseFloat(ol.getAttribute("data-duration")) || 4000,
        gap: parseFloat(ol.getAttribute("data-gap")) || 14,
      },
    };
    var offset = ol.getAttribute("data-offset") || "24px";
    var mobile = ol.getAttribute("data-mobile-offset") || "16px";
    ["top", "right", "bottom", "left"].forEach(function (side) {
      ol.style.setProperty("--offset-" + side, offset);
      ol.style.setProperty("--mobile-offset-" + side, mobile);
    });
    ol.style.setProperty("--width", WIDTH + "px");
    ol.style.setProperty("--gap", st.cfg.gap + "px");
    ol.style.setProperty("--front-toast-height", "0px");
    ol.setAttribute("data-sonner-theme", C.theme ? C.theme.resolved() : "light");

    ol.addEventListener("mouseenter", function () { setExpanded(st, true); });
    ol.addEventListener("mousemove", function () { setExpanded(st, true); });
    ol.addEventListener("mouseleave", function () {
      if (!st.interacting && !keyboardFocusIn(ol)) setExpanded(st, false);
    });
    ol.addEventListener("pointerdown", function (e) {
      var li = e.target.closest("[data-sonner-toast]");
      if (li && li.getAttribute("data-dismissible") === "false") return;
      st.interacting = true;
      timers(st);
    });
    ol.addEventListener("pointerup", function () {
      st.interacting = false;
      timers(st);
    });
    ol.addEventListener("focusin", function (e) {
      if (!ol.contains(e.relatedTarget)) st.lastFocused = e.relatedTarget || null;
      if (!st.refocusing && keyboardFocusIn(ol)) setExpanded(st, true);
    });
    ol.addEventListener("focusout", function (e) {
      if (ol.contains(e.relatedTarget)) return;
      if (!ol.matches(":hover")) setExpanded(st, false);
    });
    ol.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        setExpanded(st, false, true);
      }
    });
    toasters.push(st);
    return st;
  }

  /** The first toaster in the document (one is created if the page has none). */
  function toaster() {
    toasters = toasters.filter(function (t) { return t.section.isConnected; });
    if (toasters.length) return toasters[0];
    var section = document.querySelector("[data-castanet-toaster]");
    if (!section) {
      section = document.createElement("section");
      section.setAttribute("aria-label", "Notifications alt+T");
      section.setAttribute("tabindex", "-1");
      section.setAttribute("aria-live", "polite");
      section.setAttribute("aria-relevant", "additions text");
      section.setAttribute("aria-atomic", "false");
      section.setAttribute("data-castanet-toaster", "");
      var ol = document.createElement("ol");
      ol.className = "cn-toaster toaster group";
      ol.setAttribute("data-sonner-toaster", "");
      ol.setAttribute("data-y-position", "bottom");
      ol.setAttribute("data-x-position", "right");
      ol.setAttribute("dir", "ltr");
      ol.setAttribute("tabindex", "-1");
      section.appendChild(ol);
      document.body.appendChild(section);
    }
    return C.claim(section, "[data-castanet-toaster]", "sonner").length ? setupToaster(section) : toasters[0];
  }

  function setExpanded(st, on, collapseOnly) {
    var want = !!on;
    if (st.expanded === want) return;
    if (collapseOnly && want) return;
    st.expanded = want;
    layout(st);
  }

  // ------------------------------------------------------------------ layout

  function active(st) {
    return st.toasts.filter(function (t) { return !t.removed; });
  }

  function layout(st) {
    var list = active(st);
    var expanded = st.expanded || st.cfg.expand;
    var before = 0;
    var focused = document.activeElement;
    var holder = focused && st.ol.contains(focused) && focused.closest ? focused.closest("[data-sonner-toast]") : null;
    st.ol.style.setProperty("--front-toast-height", (list.length ? list[0].height : 0) + "px");
    list.forEach(function (t, i) {
      var el = t.el;
      el.setAttribute("data-index", String(i));
      el.setAttribute("data-front", i === 0 ? "true" : "false");
      el.setAttribute("data-visible", i < st.cfg.visible ? "true" : "false");
      el.setAttribute("data-expanded", expanded ? "true" : "false");
      el.style.setProperty("--index", String(i));
      el.style.setProperty("--toasts-before", String(i));
      el.style.setProperty("--z-index", String(list.length - i));
      el.style.setProperty("--offset", before + i * st.cfg.gap + "px");
      el.style.setProperty("--initial-height", st.cfg.expand ? "auto" : t.height + "px");
      before += t.height;
      // Hidden (collapsed behind the front one, or beyond visibleToasts): out of the tab order.
      var hidden = i >= st.cfg.visible || (!expanded && i > 0);
      el.toggleAttribute("inert", hidden);
    });
    // Collapsing (Esc, pointer leaving) makes the toasts behind the front one inert: move focus
    // that was in one of them to the front toast instead of losing it to <body>.
    if (holder && holder.hasAttribute("inert") && list.length) {
      st.refocusing = true;
      C.focus(list[0].el);
      st.refocusing = false;
    }
    st.toasts.forEach(function (t) {
      if (t.removed) t.el.setAttribute("data-expanded", expanded ? "true" : "false");
    });
    timers(st);
  }

  function measure(t) {
    var el = t.el;
    var h = el.style.height;
    el.style.height = "auto";
    t.height = Math.round(el.getBoundingClientRect().height);
    el.style.height = h;
  }

  // ------------------------------------------------------------------ timers

  function paused(st) {
    return st.expanded || st.interacting || document.hidden;
  }

  function timers(st) {
    var stop = paused(st);
    st.toasts.forEach(function (t) {
      if (t.removed || t.type === "loading" || t.duration === Infinity || !isFinite(t.duration)) {
        clearTimeout(t.timer);
        t.timer = 0;
        return;
      }
      if (stop) {
        if (t.timer) {
          clearTimeout(t.timer);
          t.timer = 0;
          t.remaining -= Date.now() - t.started;
        }
      } else if (!t.timer) {
        t.started = Date.now();
        t.timer = setTimeout(function () {
          t.timer = 0;
          if (typeof t.onAutoClose === "function") t.onAutoClose(publicToast(t));
          remove(st, t, "auto");
        }, Math.max(0, t.remaining));
      }
    });
  }

  document.addEventListener("visibilitychange", function () {
    toasters.forEach(timers);
  });

  // ------------------------------------------------------------------ toast element

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  // As safe_url in src/core.rt: javascript:, vbscript: and data: hrefs become "#" (the attribute
  // may come from markup the server didn't build with the Rattle builders, or from the JS API).
  function iconFor(st, type) {
    var tpl = st.icons[type];
    return tpl ? tpl.content.firstElementChild.cloneNode(true) : null;
  }

  function source(t) {
    return t.trigger && t.trigger.isConnected ? t.trigger : t.el;
  }

  function fill(st, t) {
    var li = t.el;
    while (li.firstChild) li.removeChild(li.firstChild);
    var close = t.closeButton != null ? t.closeButton : st.cfg.closeButton;
    li.setAttribute("data-type", t.type);
    li.setAttribute("data-rich-colors", (t.richColors != null ? t.richColors : st.cfg.richColors) ? "true" : "false");
    li.setAttribute("data-invert", (t.invert != null ? t.invert : st.cfg.invert) ? "true" : "false");
    li.setAttribute("data-dismissible", t.dismissible === false ? "false" : "true");
    li.setAttribute("data-promise", t.promise ? "true" : "false");
    li.setAttribute("aria-live", t.important ? "assertive" : "polite");
    li.setAttribute("aria-atomic", "true");
    li.setAttribute("role", "status");
    li.className = "cn-toast" + (t.className ? " " + t.className : "");
    if (close && t.type !== "loading" && t.dismissible !== false) {
      var x = el("button", { type: "button", "aria-label": "Close toast", "data-close-button": "" });
      var xi = iconFor(st, "close");
      if (xi) x.appendChild(xi);
      else x.textContent = "×";
      x.addEventListener("click", function () { remove(st, t, "close"); });
      li.appendChild(x);
    }
    if (t.type !== "default") {
      var ic = iconFor(st, t.type);
      if (ic) {
        var wrap = el("div", { "data-icon": "" });
        wrap.appendChild(ic);
        li.appendChild(wrap);
      }
    }
    var content = el("div", { "data-content": "" });
    content.appendChild(el("div", { "data-title": "" }, t.title));
    if (t.description) content.appendChild(el("div", { "data-description": "" }, t.description));
    li.appendChild(content);
    if (t.cancel && t.cancel.label) {
      var cancel = el("button", { type: "button", "data-button": "", "data-cancel": "" }, t.cancel.label);
      cancel.addEventListener("click", function (e) {
        if (t.dismissible === false) return;
        if (typeof t.cancel.onClick === "function") t.cancel.onClick(e);
        C.emit(source(t), "castanet:toast-cancel", { id: t.id });
        remove(st, t, "cancel");
      });
      li.appendChild(cancel);
    }
    if (t.action && t.action.label) {
      var action = t.action.href
        ? el("a", { href: C.safeUrl(t.action.href), "data-button": "", "data-action": "" }, t.action.label)
        : el("button", { type: "button", "data-button": "", "data-action": "" }, t.action.label);
      action.addEventListener("click", function (e) {
        if (typeof t.action.onClick === "function") t.action.onClick(e);
        if (e.defaultPrevented) return;
        if (!C.emit(source(t), "castanet:toast-action", { id: t.id }, true)) return;
        remove(st, t, "action");
      });
      li.appendChild(action);
    }
  }

  function create(st, t) {
    var li = el("li", {
      tabindex: "0",
      "data-sonner-toast": "",
      "data-styled": "true",
      "data-mounted": "false",
      "data-removed": "false",
      "data-swiping": "false",
      "data-swipe-out": "false",
      "data-swiped": "false",
      "data-y-position": st.ol.getAttribute("data-y-position") || "bottom",
      "data-x-position": st.ol.getAttribute("data-x-position") || "right",
      "data-front": "true",
      "data-expanded": "false",
      "data-visible": "true",
      "data-index": "0",
    });
    li.id = C.uid("castanet-toast");
    t.el = li;
    fill(st, t);
    swipe(st, t);
    st.ol.insertBefore(li, st.ol.firstChild);
    measure(t);
    st.toasts.unshift(t);
    layout(st);
    // Next frame: data-mounted=true starts the slide-in transition.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (!t.removed) li.setAttribute("data-mounted", "true");
      });
    });
  }

  function remove(st, t, reason) {
    if (t.removed) return;
    t.removed = true;
    clearTimeout(t.timer);
    var li = t.el;
    var hadFocus = li.contains(document.activeElement);
    li.setAttribute("data-removed", "true");
    layout(st);
    if (typeof t.onDismiss === "function" && reason !== "auto") t.onDismiss(publicToast(t));
    C.emit(source(t), "castanet:toast-dismiss", { id: t.id, reason: reason });
    if (hadFocus) {
      var next = active(st)[0];
      var back = st.lastFocused && st.lastFocused.isConnected ? st.lastFocused : null;
      C.focus(next ? next.el : back || st.ol);
    }
    setTimeout(function () {
      var i = st.toasts.indexOf(t);
      if (i >= 0) st.toasts.splice(i, 1);
      if (li.parentNode) li.parentNode.removeChild(li);
      layout(st);
      if (!active(st).length && !st.ol.contains(document.activeElement)) {
        st.expanded = false;
        st.interacting = false;
      }
    }, TIME_BEFORE_UNMOUNT);
  }

  // ------------------------------------------------------------------ swipe

  function swipe(st, t) {
    var li = t.el;
    var start = null;
    var axis = null;
    var dirs = [];
    function dampen(d) {
      return d * (1 / (1.5 + Math.abs(d) / 20));
    }
    li.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || t.dismissible === false || t.type === "loading") return;
      if (e.target.closest("button, a")) return;
      start = { x: e.clientX, y: e.clientY, time: Date.now() };
      dirs = [li.getAttribute("data-y-position")];
      if (li.getAttribute("data-x-position") !== "center") dirs.push(li.getAttribute("data-x-position"));
      axis = null;
      try {
        li.setPointerCapture(e.pointerId);
      } catch (err) {
        /* synthetic pointer */
      }
    });
    li.addEventListener("pointermove", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      if (!axis && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (!axis) return;
      var amountX = 0;
      var amountY = 0;
      if (axis === "y") {
        var okY = (dy > 0 && dirs.indexOf("bottom") >= 0) || (dy < 0 && dirs.indexOf("top") >= 0);
        amountY = okY ? dy : dampen(dy);
      } else {
        var okX = (dx > 0 && dirs.indexOf("right") >= 0) || (dx < 0 && dirs.indexOf("left") >= 0);
        amountX = okX ? dx : dampen(dx);
      }
      li.setAttribute("data-swiping", "true");
      if (Math.abs(amountX) > 0 || Math.abs(amountY) > 0) li.setAttribute("data-swiped", "true");
      li.style.setProperty("--swipe-amount-x", amountX + "px");
      li.style.setProperty("--swipe-amount-y", amountY + "px");
    });
    function end(e) {
      if (!start) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      var time = Math.max(1, Date.now() - start.time);
      start = null;
      var amount = axis === "x" ? dx : axis === "y" ? dy : 0;
      var dir = axis === "x" ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top";
      var allowed = axis && dirs.indexOf(dir) >= 0;
      if (allowed && (Math.abs(amount) >= SWIPE_THRESHOLD || Math.abs(amount) / time > 0.11)) {
        li.setAttribute("data-swipe-direction", dir === "bottom" ? "down" : dir === "top" ? "up" : dir);
        li.setAttribute("data-swipe-out", "true");
        li.setAttribute("data-swiping", "false");
        remove(st, t, "swipe");
        return;
      }
      li.setAttribute("data-swiping", "false");
      li.style.setProperty("--swipe-amount-x", "0px");
      li.style.setProperty("--swipe-amount-y", "0px");
      setTimeout(function () { li.setAttribute("data-swiped", "false"); }, 0);
    }
    li.addEventListener("pointerup", end);
    li.addEventListener("pointercancel", end);
  }

  // ------------------------------------------------------------------ API

  function publicToast(t) {
    return { id: t.id, title: t.title, description: t.description, type: t.type };
  }

  function find(id) {
    for (var i = 0; i < toasters.length; i++) {
      var st = toasters[i];
      for (var j = 0; j < st.toasts.length; j++) {
        if (st.toasts[j].id === id && !st.toasts[j].removed) return { st: st, t: st.toasts[j] };
      }
    }
    return null;
  }

  function show(title, opts) {
    opts = opts || {};
    var st = toaster();
    if (!st) return null;
    var id = opts.id != null ? opts.id : ++count;
    var duration = opts.duration != null ? Number(opts.duration) : st.cfg.duration;
    var found = find(id);
    if (found) {
      var t = found.t;
      t.title = title != null ? String(title) : t.title;
      ["description", "type", "action", "cancel", "closeButton", "richColors", "invert", "dismissible", "important", "onDismiss", "onAutoClose", "className", "promise"].forEach(function (k) {
        if (k in opts) t[k] = opts[k];
      });
      t.type = opts.type || "default";
      t.duration = duration;
      t.remaining = duration;
      clearTimeout(t.timer);
      t.timer = 0;
      fill(found.st, t);
      measure(t);
      layout(found.st);
      return id;
    }
    create(st, {
      id: id,
      title: title != null ? String(title) : "",
      description: opts.description != null ? String(opts.description) : "",
      type: opts.type || "default",
      action: opts.action || null,
      cancel: opts.cancel || null,
      closeButton: opts.closeButton,
      richColors: opts.richColors,
      invert: opts.invert,
      dismissible: opts.dismissible,
      important: !!opts.important,
      onDismiss: opts.onDismiss,
      onAutoClose: opts.onAutoClose,
      className: opts.className || "",
      promise: !!opts.promise,
      trigger: opts.trigger || null,
      duration: duration,
      remaining: duration,
      height: 0,
      timer: 0,
    });
    return id;
  }

  function typed(type) {
    return function (title, opts) {
      var o = {};
      Object.keys(opts || {}).forEach(function (k) { o[k] = opts[k]; });
      o.type = type;
      return show(title, o);
    };
  }

  var toast = function (title, opts) {
    return show(title, opts);
  };
  toast.message = typed("default");
  toast.success = typed("success");
  toast.info = typed("info");
  toast.warning = typed("warning");
  toast.error = typed("error");
  toast.loading = typed("loading");
  toast.dismiss = function (id) {
    toasters.forEach(function (st) {
      st.toasts.slice().forEach(function (t) {
        if (id == null || t.id === id) remove(st, t, "api");
      });
    });
    return id;
  };
  toast.promise = function (p, o) {
    o = o || {};
    var id = show(o.loading || "Loading…", { type: "loading", id: o.id, description: o.description, promise: true });
    var pr = typeof p === "function" ? p() : p;
    Promise.resolve(pr).then(
      function (data) {
        var msg = typeof o.success === "function" ? o.success(data) : o.success;
        if (msg == null) return toast.dismiss(id);
        show(msg, { type: "success", id: id, promise: true, description: o.description });
      },
      function (err) {
        var msg = typeof o.error === "function" ? o.error(err) : o.error;
        if (msg == null) return toast.dismiss(id);
        show(msg, { type: "error", id: id, promise: true, description: o.description });
      }
    ).then(function () {
      if (typeof o.finally === "function") o.finally();
    });
    return id;
  };
  C.toast = toast;

  // ------------------------------------------------------------------ declarative

  function optionsFrom(src) {
    var g = function (k) { return src.getAttribute("data-toast-" + k); };
    var o = { type: g("type") || "default" };
    if (g("description")) o.description = g("description");
    if (g("action")) o.action = { label: g("action"), href: g("action-href") || null };
    if (g("cancel")) o.cancel = { label: g("cancel") };
    if (g("duration")) o.duration = g("duration") === "Infinity" ? Infinity : parseFloat(g("duration"));
    if (g("close-button")) o.closeButton = g("close-button") === "true";
    if (g("dismissible") === "false") o.dismissible = false;
    if (g("important") === "true") o.important = true;
    if (g("id")) o.id = g("id");
    return o;
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-castanet-toast]");
    if (!t || t.tagName === "TEMPLATE" || C.isDisabled(t)) return;
    var o = optionsFrom(t);
    o.trigger = t;
    show(t.getAttribute("data-castanet-toast"), o);
  });

  document.addEventListener("keydown", function (e) {
    if (!e.altKey || e.code !== "KeyT" || e.ctrlKey || e.metaKey) return;
    var st = toaster();
    if (!st || !active(st).length) return;
    e.preventDefault();
    setExpanded(st, true);
    C.focus(st.ol);
  });

  document.addEventListener("castanet:theme-change", function (e) {
    toasters.forEach(function (st) {
      st.ol.setAttribute("data-sonner-theme", e.detail && e.detail.resolved ? e.detail.resolved : C.theme.resolved());
    });
  });

  C.register("sonner", function (root) {
    C.claim(root, "[data-castanet-toaster]", "sonner").forEach(setupToaster);
    C.claim(root, "template[data-castanet-flash]", "sonner-flash").forEach(function (tpl) {
      show(tpl.getAttribute("data-toast-title") || "", optionsFrom(tpl));
      if (tpl.parentNode) tpl.parentNode.removeChild(tpl);
    });
  });
})(window.Castanet);
