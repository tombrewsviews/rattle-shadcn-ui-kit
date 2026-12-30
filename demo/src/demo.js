/*
 * Castanet UI demo: behaviour for a few demo pages only (not part of the kit). An external file,
 * so the demo pages need no inline script and run under a strict CSP. Every listener is delegated
 * on the document and keyed on ids that only its own page has.
 */
(function () {
  "use strict";

  // ---- message_scroller: the composer appends your message (a scroll anchor) and streams a reply.
  document.addEventListener("submit", function (e) {
    var form = e.target.closest("#chat-composer");
    if (!form) return;
    e.preventDefault();
    var input = form.querySelector("input");
    var said = input.value.trim() || "Can you summarise the thread?";
    input.value = "";
    var content = document.getElementById("chat-content");
    var mine = document.createElement("div");
    mine.innerHTML = '<div data-slot="message-scroller-item" class="cn-message-scroller-item" data-scroll-anchor><div data-slot="message" data-align="end" class="cn-message group/message"><div data-slot="message-content" class="cn-message-content"><div data-slot="bubble" data-variant="default" data-align="start" class="cn-bubble group/bubble"><div data-slot="bubble-content" class="cn-bubble-content"></div></div></div></div></div>';
    mine.querySelector('[data-slot="bubble-content"]').textContent = said;
    content.appendChild(mine.firstChild);
    var reply = document.createElement("div");
    reply.innerHTML = '<div data-slot="message-scroller-item" class="cn-message-scroller-item"><div data-slot="message" data-align="start" class="cn-message group/message"><div data-slot="message-content" class="cn-message-content"><div data-slot="bubble" data-variant="ghost" data-align="start" class="cn-bubble group/bubble"><div data-slot="bubble-content" class="cn-bubble-content"></div></div></div></div></div>';
    var target = reply.querySelector('[data-slot="bubble-content"]');
    content.appendChild(reply.firstChild);
    var words = "The team sped up the dashboard with a cache layer, saw one retried timeout in the nightly export and will add an alert for it, and is renaming the Misc tab to Other reports in today's release. Nothing else is blocking.".split(" ");
    var i = 0;
    var timer = setInterval(function () {
      target.textContent += (i ? " " : "") + words[i++];
      if (i >= words.length) clearInterval(timer);
    }, 40);
  });

  // ---- sonner: the promise example and the position switcher.
  document.addEventListener("click", function (e) {
    var p = e.target.closest("#toast-promise");
    if (p) {
      Castanet.toast.promise(new Promise(function (resolve) { setTimeout(function () { resolve({ name: "Sonner" }); }, 1500); }), {
        loading: "Loading...",
        success: function (data) { return data.name + " toast has been added"; },
        error: "Error",
      });
    }
    var pos = e.target.closest("[data-demo-position]");
    if (pos) {
      var v = pos.getAttribute("data-demo-position").split("-");
      var ol = document.querySelector("[data-sonner-toaster]");
      ol.setAttribute("data-y-position", v[0]);
      ol.setAttribute("data-x-position", v[1]);
      Castanet.toast("Event has been created", { description: "Shown " + v.join(" ") });
    }
  });

  // ---- drawer: shadcn's "Move Goal" +/- buttons (200 to 400, in steps of 10).
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#goal-decrease, #goal-increase");
    var out = document.getElementById("goal-value");
    if (!b || !out) return;
    var v = parseInt(out.textContent, 10) || 350;
    v = Math.max(200, Math.min(400, v + (b.id === "goal-increase" ? 10 : -10)));
    out.textContent = String(v);
    document.getElementById("goal-decrease").disabled = v <= 200;
    document.getElementById("goal-increase").disabled = v >= 400;
  });
})();
