/*
 * Sidebar (port path C). Behaviour modelled on shadcn's SidebarProvider / Sidebar (MIT), the
 * mobile sheet on Radix Dialog, the tooltips on Radix Tooltip (MIT).
 * Markup (src/sidebar.rt): [data-slot=sidebar-wrapper] (the provider, with
 * data-castanet-sidebar-cookie / -cookie-max-age / -shortcut) holding .cn-sidebar[data-slot=sidebar]
 * (data-state expanded|collapsed, data-collapsible, data-castanet-collapsible = its mode) and
 * triggers ([data-sidebar=trigger], [data-sidebar=rail]).
 * - Desktop (>= 768px): a trigger, the rail or Ctrl/⌘+B toggle expanded ↔ collapsed and write the
 *   cookie (`sidebar_state=true|false; path=/; max-age=604800`, as shadcn).
 * - Mobile (< 768px): they open the sidebar as a sheet: data-mobile-state=open on the sidebar,
 *   data-state=open on its container (role=dialog, aria-modal); focus moves in and is trapped;
 *   Esc, a click on the backdrop or a trigger close it and focus returns.
 * - A [data-sidebar=menu-button][data-tooltip] shows its tooltip on the right on hover / focus
 *   while the sidebar is collapsed (desktop only).
 * Events (bubbling, on the wrapper): castanet:open / castanet:close, detail { mobile }.
 * API: Castanet.sidebar(el) → { state(), open(), setOpen(bool), openMobile(), setOpenMobile(bool),
 *   isMobile(), toggleSidebar() } (shadcn's useSidebar).
 */
(function (C) {
  "use strict";
  var media = window.matchMedia ? window.matchMedia("(width < 48rem)") : null;
  var mobile = {}; // the open mobile sheet: { wrapper, sidebar, container, release, restore, saved }

  function isMobile() {
    return !!(media && media.matches);
  }
  function wrapperOf(el) {
    return el.closest('[data-slot="sidebar-wrapper"]');
  }
  function sidebarOf(wrapper) {
    var list = wrapper.querySelectorAll('.cn-sidebar[data-slot="sidebar"]');
    for (var i = 0; i < list.length; i++) if (wrapperOf(list[i]) === wrapper) return list[i];
    return null;
  }
  function containerOf(sidebar) {
    for (var i = 0; i < sidebar.children.length; i++) {
      if (sidebar.children[i].getAttribute("data-slot") === "sidebar-container") return sidebar.children[i];
    }
    return null;
  }
  function triggersOf(wrapper) {
    return Array.prototype.filter.call(wrapper.querySelectorAll('[data-sidebar="trigger"]'), function (t) {
      return wrapperOf(t) === wrapper;
    });
  }
  function isOpen(wrapper) {
    var sb = sidebarOf(wrapper);
    if (mobile.sidebar && mobile.sidebar === sb && mobile.saved) return mobile.saved.state === "expanded";
    return (sb ? sb.getAttribute("data-state") : wrapper.getAttribute("data-state")) !== "collapsed";
  }
  function isMobileOpen(wrapper) {
    return mobile.wrapper === wrapper && mobile.open === true;
  }
  function syncTriggers(wrapper) {
    var expanded = isMobile() ? isMobileOpen(wrapper) : isOpen(wrapper);
    var sb = sidebarOf(wrapper);
    var c = sb && containerOf(sb);
    triggersOf(wrapper).forEach(function (t) {
      t.setAttribute("aria-expanded", expanded ? "true" : "false");
      if (c) t.setAttribute("aria-controls", C.ensureId(c, "sidebar"));
    });
  }

  function setOpen(wrapper, open) {
    var sb = sidebarOf(wrapper);
    var state = open ? "expanded" : "collapsed";
    wrapper.setAttribute("data-state", state);
    if (sb) {
      if (mobile.sidebar === sb && mobile.saved) {
        mobile.saved.state = state;
        mobile.saved.collapsible = open ? "" : sb.getAttribute("data-castanet-collapsible") || "offcanvas";
      } else {
        sb.setAttribute("data-state", state);
        sb.setAttribute("data-collapsible", open ? "" : sb.getAttribute("data-castanet-collapsible") || "offcanvas");
      }
    }
    var name = wrapper.getAttribute("data-castanet-sidebar-cookie");
    if (name) {
      var age = wrapper.getAttribute("data-castanet-sidebar-cookie-max-age") || "604800";
      document.cookie = name + "=" + (open ? "true" : "false") + "; path=/; max-age=" + age;
    }
    hideTooltip();
    syncTriggers(wrapper);
    C.emit(wrapper, open ? "castanet:open" : "castanet:close", { mobile: false });
  }

  function openMobile(wrapper, opener) {
    var sb = sidebarOf(wrapper);
    var c = sb && containerOf(sb);
    if (!c || isMobileOpen(wrapper)) return;
    if (mobile.wrapper) closeMobile(mobile.wrapper, true);
    mobile = {
      wrapper: wrapper,
      sidebar: sb,
      container: c,
      open: true,
      restore: C.returnFocus(opener),
      saved: { state: sb.getAttribute("data-state"), collapsible: sb.getAttribute("data-collapsible") },
    };
    // The sheet always shows the full sidebar (shadcn renders it outside the collapsed state).
    sb.setAttribute("data-state", "expanded");
    sb.setAttribute("data-collapsible", "");
    sb.setAttribute("data-mobile-state", "open");
    sb.setAttribute("data-mobile", "true");
    c.setAttribute("role", "dialog");
    c.setAttribute("aria-modal", "true");
    c.setAttribute("aria-label", c.getAttribute("data-mobile-label") || "Sidebar");
    C.setState(c, "open");
    mobile.release = C.trapFocus(c);
    var first = C.focusable(c)[0];
    if (!first) {
      c.tabIndex = -1;
      first = c;
    }
    C.focus(first);
    syncTriggers(wrapper);
    C.emit(wrapper, "castanet:open", { mobile: true });
  }

  function closeMobile(wrapper, instant) {
    if (mobile.wrapper !== wrapper || !mobile.open) return;
    var m = mobile;
    m.open = false;
    if (m.release) m.release();
    function finish() {
      if (mobile === m) mobile = {};
      m.sidebar.removeAttribute("data-mobile-state");
      m.sidebar.removeAttribute("data-mobile");
      m.sidebar.setAttribute("data-state", m.saved.state || "expanded");
      m.sidebar.setAttribute("data-collapsible", m.saved.collapsible || "");
      m.container.removeAttribute("role");
      m.container.removeAttribute("aria-modal");
      m.container.removeAttribute("aria-label");
      m.container.removeAttribute("data-state");
      syncTriggers(wrapper);
    }
    m.sidebar.setAttribute("data-mobile-state", "closed");
    if (instant) finish();
    else C.setState(m.container, "closed").then(function (still) {
      if (still && !m.open) finish();
    });
    if (!instant && m.restore) m.restore();
    syncTriggers(wrapper);
    C.emit(wrapper, "castanet:close", { mobile: true });
  }

  function toggle(wrapper, opener) {
    if (isMobile()) {
      if (isMobileOpen(wrapper)) closeMobile(wrapper);
      else openMobile(wrapper, opener);
    } else {
      setOpen(wrapper, !isOpen(wrapper));
    }
  }

  C.sidebar = function (el) {
    var wrapper = el.matches('[data-slot="sidebar-wrapper"]') ? el : wrapperOf(el);
    if (!wrapper) return null;
    return {
      state: function () { return isOpen(wrapper) ? "expanded" : "collapsed"; },
      open: function () { return isOpen(wrapper); },
      setOpen: function (open) { if (open !== isOpen(wrapper)) setOpen(wrapper, !!open); },
      openMobile: function () { return isMobileOpen(wrapper); },
      setOpenMobile: function (open) { if (open) openMobile(wrapper, document.activeElement); else closeMobile(wrapper); },
      isMobile: isMobile,
      toggleSidebar: function () { toggle(wrapper, document.activeElement); },
    };
  };

  C.register("sidebar", function (root) {
    C.claim(root, '[data-slot="sidebar-wrapper"]', "sidebar").forEach(syncTriggers);
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest('[data-sidebar="trigger"], [data-sidebar="rail"]');
    var wrapper = t && wrapperOf(t);
    if (wrapper && !C.isDisabled(t)) {
      toggle(wrapper, t.getAttribute("data-sidebar") === "trigger" ? t : null);
      return;
    }
    // A click on the mobile backdrop (the sidebar element itself, outside its container).
    if (mobile.open && e.target === mobile.sidebar) closeMobile(mobile.wrapper);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && mobile.open) {
      e.preventDefault();
      closeMobile(mobile.wrapper);
      return;
    }
    if (e.key === "Escape") hideTooltip();
    if ((e.key === "b" || e.key === "B") && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
      var wrappers = Array.prototype.filter.call(document.querySelectorAll('[data-slot="sidebar-wrapper"]'), function (w) {
        return w.getAttribute("data-castanet-sidebar-shortcut") === "b";
      });
      if (!wrappers.length) return;
      e.preventDefault();
      wrappers.forEach(function (w) { toggle(w, document.activeElement); });
    }
  });

  if (media) {
    var onChange = function () {
      if (!isMobile() && mobile.open) closeMobile(mobile.wrapper, true);
      hideTooltip();
      Array.prototype.forEach.call(document.querySelectorAll('[data-slot="sidebar-wrapper"]'), syncTriggers);
    };
    if (media.addEventListener) media.addEventListener("change", onChange);
    else if (media.addListener) media.addListener(onChange);
  }

  // ------------------------------------------------------------ tooltips (collapsed, desktop)

  var tip = null;
  var tipFor = null;

  function tooltipEl() {
    if (tip && tip.isConnected) return tip;
    tip = document.createElement("div");
    tip.className = "cn-sidebar-tooltip";
    tip.setAttribute("data-slot", "tooltip-content");
    tip.setAttribute("role", "tooltip");
    tip.setAttribute("popover", "manual");
    tip.setAttribute("data-state", "closed");
    tip.id = C.uid("sidebar-tooltip");
    document.body.appendChild(tip);
    return tip;
  }

  function showTooltip(button) {
    var sb = button.closest('.cn-sidebar[data-slot="sidebar"]');
    if (!sb || sb.getAttribute("data-state") !== "collapsed" || sb.hasAttribute("data-mobile-state") || isMobile()) return;
    var t = tooltipEl();
    tipFor = button;
    t.textContent = button.getAttribute("data-tooltip") || "";
    var arrow = document.createElement("span");
    arrow.className = "cn-sidebar-tooltip-arrow";
    arrow.setAttribute("aria-hidden", "true");
    t.appendChild(arrow);
    if (typeof t.showPopover === "function" && !t.matches(":popover-open")) t.showPopover();
    C.setState(t, "open");
    C.position(t, button, { side: "right", align: "center", sideOffset: 0, prefix: "radix-tooltip-content" });
    button.setAttribute("aria-describedby", t.id);
  }

  function hideTooltip() {
    if (!tip || !tipFor) return;
    var t = tip;
    tipFor.removeAttribute("aria-describedby");
    tipFor = null;
    C.setState(t, "closed").then(function (still) {
      if (still && typeof t.hidePopover === "function" && t.matches(":popover-open")) t.hidePopover();
    });
  }

  function tooltipTarget(e) {
    return e.target.closest && e.target.closest('[data-sidebar="menu-button"][data-tooltip]');
  }
  document.addEventListener("pointerover", function (e) {
    var b = tooltipTarget(e);
    if (b && b !== tipFor) showTooltip(b);
  });
  document.addEventListener("pointerout", function (e) {
    var b = tooltipTarget(e);
    if (b && b === tipFor && !(e.relatedTarget && b.contains(e.relatedTarget))) hideTooltip();
  });
  document.addEventListener("focusin", function (e) {
    var b = tooltipTarget(e);
    if (b && b.matches(":focus-visible")) showTooltip(b);
    else if (tipFor && !b) hideTooltip();
  });
  document.addEventListener("focusout", function (e) {
    if (tooltipTarget(e) === tipFor) hideTooltip();
  });
  document.addEventListener("pointerdown", function () {
    hideTooltip();
  });
})(window.Castanet);
