/*
 * Input OTP (port path C). Behaviour modelled on the input-otp library (MIT) that shadcn's
 * InputOTP wraps.
 *
 * Markup (src/input_otp.rt): a [data-input-otp-container] holding the slots
 * ([data-slot=input-otp-slot][data-index]) and one transparent <input data-input-otp> laid over
 * them. The input holds the value; this script mirrors it into the slots:
 *
 * - each slot shows its character; the slot at the selection gets data-active="true" (focus
 *   ring) and, when empty, a blinking fake caret;
 * - selection is kept as the library keeps it: on focus the caret goes to the end (or the last
 *   character is selected when full); a collapsed caret inside the value selects the character
 *   after it, so typing overwrites it; ← → move one slot;
 * - a change that doesn't match the input's `pattern` (a regular expression for the whole
 *   value) is rejected;
 * - events on the input: `castanet:value-change` ({ value }), and `castanet:complete`
 *   ({ value }) once every slot is filled.
 */
(function (C) {
  "use strict";
  var INPUT = "input[data-input-otp]";
  var last = new WeakMap(); // input -> last accepted value

  function container(input) {
    return input.closest("[data-input-otp-container]");
  }
  function maxOf(input) {
    var n = parseInt(input.getAttribute("maxlength"), 10);
    return n > 0 ? n : 6;
  }
  function regexOf(input) {
    var p = input.getAttribute("pattern");
    if (!p) return null;
    try {
      return new RegExp(p);
    } catch (err) {
      return null;
    }
  }

  function render(input) {
    var box = container(input);
    if (!box) return;
    var value = input.value;
    var focused = document.activeElement === input;
    var s = input.selectionStart;
    var e = input.selectionEnd;
    var slots = box.querySelectorAll('[data-slot="input-otp-slot"]');
    Array.prototype.forEach.call(slots, function (slot, pos) {
      var i = parseInt(slot.getAttribute("data-index"), 10);
      if (!(i >= 0)) i = pos;
      var ch = value.charAt(i);
      var active = focused && s !== null && e !== null && ((s === e && i === s) || (i >= s && i < e));
      slot.setAttribute("data-active", active ? "true" : "false");
      var caret = active && !ch;
      if (slot.textContent !== ch || !!slot.querySelector(".cn-input-otp-caret") !== caret) {
        slot.textContent = ch;
        if (caret) {
          var wrap = document.createElement("div");
          wrap.className = "cn-input-otp-caret";
          wrap.appendChild(document.createElement("div"));
          slot.appendChild(wrap);
        }
      }
    });
  }

  /** The library's selection model (see the header). */
  function normalize(input) {
    if (document.activeElement !== input) return;
    var s = input.selectionStart;
    var e = input.selectionEnd;
    if (s === null || s !== e) return;
    var len = input.value.length;
    var max = maxOf(input);
    if (s < len) input.setSelectionRange(s, s + 1);
    else if (len >= max) input.setSelectionRange(max - 1, max);
  }

  function isOtp(el) {
    return !!(el && el.matches && el.matches(INPUT));
  }

  C.register("input-otp", function (root) {
    C.claim(root, INPUT, "input-otp").forEach(function (input) {
      last.set(input, input.value);
      render(input);
    });
  });

  document.addEventListener("focusin", function (e) {
    var input = e.target;
    if (!isOtp(input)) return;
    var len = input.value.length;
    input.setSelectionRange(Math.min(len, maxOf(input) - 1), len);
    render(input);
  });
  document.addEventListener("focusout", function (e) {
    if (isOtp(e.target)) render(e.target);
  });

  document.addEventListener("input", function (e) {
    var input = e.target;
    if (!isOtp(input)) return;
    var re = regexOf(input);
    var prev = last.has(input) ? last.get(input) : "";
    if (re && input.value !== "" && !re.test(input.value)) {
      var at = Math.min(prev.length, input.selectionStart === null ? prev.length : input.selectionStart);
      input.value = prev;
      input.setSelectionRange(at, at);
      normalize(input);
      render(input);
      return;
    }
    last.set(input, input.value);
    normalize(input);
    render(input);
    if (input.value !== prev) {
      C.emit(input, "castanet:value-change", { value: input.value });
      if (input.value.length === maxOf(input)) C.emit(input, "castanet:complete", { value: input.value });
    }
  });

  // ← / → move one slot at a time (handled here, not left to selectionchange, which fires later).
  document.addEventListener("keydown", function (e) {
    var input = e.target;
    if (!isOtp(input) || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    var s = input.selectionStart;
    if (s === null) return;
    var len = input.value.length;
    var max = maxOf(input);
    var to = e.key === "ArrowLeft" ? Math.max(0, s - 1) : Math.min(len, s + 1);
    e.preventDefault();
    if (to < len) input.setSelectionRange(to, to + 1);
    else if (len >= max) input.setSelectionRange(max - 1, max);
    else input.setSelectionRange(len, len);
    render(input);
  });

  // Caret moves (arrows, clicks, Home/End) only fire selectionchange.
  document.addEventListener("selectionchange", function () {
    var input = document.activeElement;
    if (!isOtp(input)) return;
    normalize(input);
    render(input);
  });

  document.addEventListener("reset", function (e) {
    var form = e.target;
    setTimeout(function () {
      Array.prototype.forEach.call(form.querySelectorAll ? form.querySelectorAll(INPUT) : [], function (input) {
        last.set(input, input.value);
        render(input);
      });
    }, 0);
  });
})(window.Castanet);
