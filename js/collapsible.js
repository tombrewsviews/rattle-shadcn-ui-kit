/*
 * Collapsible (port path B). Behaviour modelled on Radix UI's Collapsible (MIT).
 * Markup (src/collapsible.rt): [data-slot=collapsible] holding a trigger
 * ([data-castanet-trigger=collapsible], aria-expanded) and a [data-slot=collapsible-content],
 * hidden="until-found" while closed (find-in-page reveals it: the beforematch event opens it).
 * A trigger with aria-controls toggles that element instead.
 * - Click (or Enter / Space on the button) toggles. data-state="open|closed" on the root, the
 *   trigger(s) and the content; --radix-collapsible-content-height/-width are set while open.
 * Events (bubbling, on the root, else the content): castanet:open, castanet:close.
 * API: Castanet.collapsible.open(rootOrContent) / .close(..) / .toggle(..).
 */
(function (C) {
  "use strict";
  var TRIGGER = '[data-castanet-trigger="collapsible"]';

  function rootOf(el) {
    return el.closest('[data-slot="collapsible"]');
  }
  function contentOf(root) {
    var list = root.querySelectorAll('[data-slot="collapsible-content"]');
    for (var i = 0; i < list.length; i++) if (rootOf(list[i]) === root) return list[i];
    return null;
  }
  function triggersOf(content) {
    var root = rootOf(content);
    var list = [];
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll(TRIGGER), function (t) {
        if (rootOf(t) === root && !t.hasAttribute("aria-controls")) list.push(t);
      });
    }
    if (content.id) {
      Array.prototype.forEach.call(document.querySelectorAll('[aria-controls="' + CSS.escape(content.id) + '"]'), function (t) {
        if (t.matches(TRIGGER) && list.indexOf(t) < 0) list.push(t);
      });
    }
    return list;
  }
  function resolve(el) {
    if (!el) return null;
    if (el.matches('[data-slot="collapsible-content"]')) return el;
    if (el.matches(TRIGGER) && el.getAttribute("aria-controls")) return document.getElementById(el.getAttribute("aria-controls"));
    var root = el.matches('[data-slot="collapsible"]') ? el : rootOf(el);
    return root ? contentOf(root) : null;
  }
  function isOpen(content) {
    return content.getAttribute("data-state") === "open";
  }

  function set(content, open) {
    if (!content || isOpen(content) === open) return;
    var root = rootOf(content);
    var triggers = triggersOf(content);
    triggers.forEach(function (t) {
      t.setAttribute("aria-expanded", open ? "true" : "false");
    });
    var also = triggers.concat(root ? [root] : []);
    if (open) {
      content.removeAttribute("hidden");
      var r = content.getBoundingClientRect();
      content.style.setProperty("--radix-collapsible-content-height", content.scrollHeight + "px");
      content.style.setProperty("--radix-collapsible-content-width", r.width + "px");
      C.setState(content, "open", also);
    } else {
      content.style.setProperty("--radix-collapsible-content-height", content.getBoundingClientRect().height + "px");
      C.setState(content, "closed", also).then(function (still) {
        if (still) content.setAttribute("hidden", "until-found");
      });
    }
    C.emit(root || content, open ? "castanet:open" : "castanet:close", { content: content });
  }

  C.collapsible = {
    open: function (el) { set(resolve(el), true); },
    close: function (el) { set(resolve(el), false); },
    toggle: function (el) {
      var c = resolve(el);
      if (c) set(c, !isOpen(c));
    },
  };

  C.register("collapsible", function (root) {
    C.claim(root, '[data-slot="collapsible-content"]', "collapsible").forEach(function (content) {
      C.ensureId(content, "collapsible-content");
      triggersOf(content).forEach(function (t) {
        if (!t.hasAttribute("aria-controls")) t.setAttribute("aria-controls", content.id);
      });
      content.addEventListener("beforematch", function () {
        set(content, true);
      });
    });
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(TRIGGER);
    if (!t || C.isDisabled(t)) return;
    var root = rootOf(t);
    if (root && root.hasAttribute("data-disabled") && !t.getAttribute("aria-controls")) return;
    C.collapsible.toggle(t);
  });
})(window.Castanet);
