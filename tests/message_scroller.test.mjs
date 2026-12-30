// Message Scroller: markup/ARIA, start at the end, stick-to-end, unstick on scroll up, scroll
// anchors, the start/end buttons (pointer and keyboard), the JS API and the chat demo.
import { attr, focused, rect } from "./lib/dom.mjs";

const vpState = (page, id) =>
  page.eval((i) => {
    const vp = document.getElementById(i);
    return { top: vp.scrollTop, max: vp.scrollHeight - vp.clientHeight, pending: vp.hasAttribute("data-pending-scroll") };
  }, id);
const atEnd = async (page, id) => {
  const s = await vpState(page, id);
  return s.max - s.top <= 4;
};
const until = (page, fn, message, ...args) => page.until(fn, { timeout: 3000, message }, ...args);

function append(page, contentId, text, anchor = false) {
  return page.eval(
    (c, t, a) => {
      const item = document.createElement("div");
      item.setAttribute("data-slot", "message-scroller-item");
      item.className = "cn-message-scroller-item";
      if (a) item.setAttribute("data-scroll-anchor", "");
      item.id = "added-" + Math.random().toString(36).slice(2);
      item.style.height = "120px";
      item.textContent = t;
      document.getElementById(c).appendChild(item);
      return item.id;
    },
    contentId,
    text,
    anchor
  );
}

async function scrollUp(page, id, px = 300) {
  const c = await page.center(`#${id}`);
  await page.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: c.x, y: c.y, deltaX: 0, deltaY: -px });
  await page.until((i) => { const v = document.getElementById(i); return v.scrollHeight - v.scrollTop - v.clientHeight > 50; }, { message: "wheel did not scroll up" }, id);
}

export default {
  "markup: data-slots, role=log, focusable viewport, inactive buttons out of the tab order": async ({ page, assert }) => {
    assert.equal(await attr(page, "#scroller-basic", "data-slot"), "message-scroller");
    assert.equal(await attr(page, "#scroller-basic-viewport", "data-slot"), "message-scroller-viewport");
    assert.equal(await attr(page, "#scroller-basic-viewport", "tabindex"), "0");
    assert.equal(await attr(page, "#scroller-basic-viewport", "role"), "region");
    assert.equal(await attr(page, "#scroller-basic-viewport", "aria-label"), "Conversation");
    assert.equal(await attr(page, "#scroller-basic-content", "role"), "log");
    assert.equal(await attr(page, "#scroller-basic-content", "aria-relevant"), "additions");
    assert.equal(await attr(page, "#scroller-basic-end", "data-slot"), "message-scroller-button");
    assert.equal(await attr(page, "#scroller-basic-end", "data-direction"), "end");
    assert.equal(await attr(page, "#scroller-basic-end", "data-variant"), "secondary");
    assert.equal(await attr(page, "#scroller-basic-end", "data-size"), "icon-sm");
    assert.equal(await attr(page, "#scroller-basic-end", "data-active"), "false");
    assert.equal(await attr(page, "#scroller-basic-end", "tabindex"), "-1");
    assert.equal(await attr(page, "#scroller-basic-end", "aria-hidden"), "true");
    const label = await page.eval(() => document.querySelector("#scroller-basic-end .sr-only").textContent);
    assert.equal(label, "Scroll to end");
    const opacity = await page.eval(() => getComputedStyle(document.getElementById("scroller-basic-end")).opacity);
    assert.equal(opacity, "0");
  },

  "starts scrolled to the end and drops data-pending-scroll": async ({ page, assert }) => {
    for (const id of ["scroller-basic-viewport", "scroller-both-viewport", "chat-viewport"]) {
      const s = await vpState(page, id);
      assert.equal(s.pending, false, `${id} still pending`);
      assert.ok(s.max > 100, `${id} overflows`);
      assert.ok(await atEnd(page, id), `${id} at the end (${s.top}/${s.max})`);
    }
    // The last message is visible inside the viewport.
    await page.center("#chat-viewport");
    const vp = await rect(page, "#chat-viewport");
    const last = await page.eval(() => {
      const items = document.querySelectorAll("#chat-content > [data-slot=message-scroller-item]");
      const r = items[items.length - 1].getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, height: r.height };
    });
    assert.ok(last.height > 20, "the last item is rendered");
    assert.ok(last.bottom <= vp.bottom + 1 && last.top >= vp.top, "the last item is inside the viewport");
  },

  "wheel up unsticks and shows the end button; clicking it scrolls back and hides it": async ({ page, assert }) => {
    await scrollUp(page, "scroller-basic-viewport");
    await until(page, () => document.getElementById("scroller-basic-end").dataset.active === "true", "button did not activate");
    assert.equal(await attr(page, "#scroller-basic-end", "tabindex"), null, "active button is tabbable");
    assert.equal(await attr(page, "#scroller-basic-end", "aria-hidden"), null);
    await page.settle();
    const b = await rect(page, "#scroller-basic-end");
    const vp = await rect(page, "#scroller-basic");
    assert.near(vp.bottom - b.bottom, 16, 1, "bottom-4");
    assert.near(b.left + b.width / 2, vp.left + vp.width / 2, 1, "centred");
    assert.equal(b.height, 32, "icon-sm");
    await page.click("#scroller-basic-end");
    await until(page, () => { const v = document.getElementById("scroller-basic-viewport"); return v.scrollHeight - v.scrollTop - v.clientHeight <= 4; }, "did not scroll to the end");
    await until(page, () => document.getElementById("scroller-basic-end").dataset.active === "false", "button stayed active");
  },

  "keyboard: Home on the viewport scrolls up, Tab reaches the end button, Enter scrolls to the end": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("scroller-basic-viewport").focus());
    await page.press("Home");
    await until(page, () => document.getElementById("scroller-basic-viewport").scrollTop < 5, "Home did not scroll");
    await until(page, () => document.getElementById("scroller-basic-end").dataset.active === "true", "button did not activate");
    await page.press("Tab");
    assert.equal(await focused(page), "#scroller-basic-end");
    await page.press("Enter");
    await until(page, () => document.getElementById("scroller-basic-end").dataset.active === "false", "Enter did not scroll to the end");
    assert.equal(await focused(page), "#scroller-basic-viewport", "focus moves to the viewport when the button hides");
  },

  "keyboard: PageUp unsticks and scrolls up; PageDown at the end keeps it stuck": async ({ page, assert }) => {
    await page.eval(() => document.getElementById("scroller-basic-viewport").focus());
    await page.press("PageDown");
    await page.settle();
    assert.ok(await atEnd(page, "scroller-basic-viewport"), "still at the end");
    assert.equal(await attr(page, "#scroller-basic-end", "data-active"), "false");
    const before = (await vpState(page, "scroller-basic-viewport")).top;
    await page.press("PageUp");
    await until(page, (b) => document.getElementById("scroller-basic-viewport").scrollTop < b - 20, "PageUp did not scroll", before);
    await until(page, () => document.getElementById("scroller-basic-end").dataset.active === "true", "button did not activate");
  },

  "stuck at the end: new items and growing text keep it there": async ({ page, assert }) => {
    await append(page, "scroller-basic-content", "new message");
    await until(page, () => { const v = document.getElementById("scroller-basic-viewport"); return v.scrollHeight - v.scrollTop - v.clientHeight <= 4; }, "did not follow the new item");
    await page.settle();
    // Streaming: the last item grows.
    await page.eval(() => {
      const items = document.querySelectorAll("#scroller-basic-content > [data-slot=message-scroller-item]");
      items[items.length - 1].style.height = "400px";
    });
    await until(page, () => { const v = document.getElementById("scroller-basic-viewport"); return v.scrollHeight - v.scrollTop - v.clientHeight <= 4; }, "did not follow the growth");
    assert.ok(await atEnd(page, "scroller-basic-viewport"));
  },

  "scrolled up: new items do not move the view": async ({ page, assert }) => {
    await scrollUp(page, "scroller-basic-viewport");
    await page.settle();
    const before = (await vpState(page, "scroller-basic-viewport")).top;
    await append(page, "scroller-basic-content", "while reading history");
    await new Promise((r) => setTimeout(r, 300));
    const after = await vpState(page, "scroller-basic-viewport");
    assert.near(after.top, before, 1, "scroll position kept");
    assert.equal(await attr(page, "#scroller-basic-end", "data-active"), "true");
  },

  "an added scroll anchor is scrolled to the top of the viewport": async ({ page, assert }) => {
    const id = await append(page, "scroller-basic-content", "anchored question", true);
    await append(page, "scroller-basic-content", "answer 1");
    await append(page, "scroller-basic-content", "answer 2");
    await page.until((i) => {
      const it = document.getElementById(i).getBoundingClientRect();
      const vp = document.getElementById("scroller-basic-viewport").getBoundingClientRect();
      return Math.abs(it.top - (vp.top + 16)) <= 2;
    }, { message: "anchor not at the top (viewport padding 1rem)" }, id);
    assert.equal(await attr(page, "#scroller-basic-end", "data-active"), "true", "content below the anchor");
  },

  "start button: active away from the start, scrolls to the top": async ({ page, assert }) => {
    assert.equal(await attr(page, "#scroller-both-start", "data-direction"), "start");
    assert.equal(await attr(page, "#scroller-both-start", "data-active"), "true");
    assert.equal(await attr(page, "#scroller-both-end", "data-active"), "false");
    const label = await page.eval(() => document.querySelector("#scroller-both-start .sr-only").textContent);
    assert.equal(label, "Scroll to start");
    const rot = await page.eval(() => getComputedStyle(document.querySelector("#scroller-both-start svg")).rotate);
    assert.equal(rot, "180deg", "arrow points up");
    const b = await rect(page, "#scroller-both-start");
    const vp = await rect(page, "#scroller-both");
    assert.near(b.top - vp.top, 16, 1, "top-4");
    await page.click("#scroller-both-start");
    await until(page, () => document.getElementById("scroller-both-viewport").scrollTop <= 4, "did not scroll to the start");
    await until(page, () => document.getElementById("scroller-both-start").dataset.active === "false", "start stayed active");
    assert.equal(await attr(page, "#scroller-both-end", "data-active"), "true");
  },

  "API: scrollToStart / scrollToEnd / isAtEnd and castanet:scroll-state events": async ({ page, assert }) => {
    const events = await page.eval(async () => {
      const root = document.getElementById("scroller-basic");
      const got = [];
      root.addEventListener("castanet:scroll-state", (e) => got.push(e.detail));
      Castanet.messageScroller.scrollToStart(root, false);
      await new Promise((r) => setTimeout(r, 100));
      const startEnd = Castanet.messageScroller.isAtEnd(root);
      Castanet.messageScroller.scrollToEnd(root, false);
      await new Promise((r) => setTimeout(r, 100));
      return { got, startEnd, end: Castanet.messageScroller.isAtEnd(root) };
    });
    assert.equal(events.startEnd, false);
    assert.equal(events.end, true);
    assert.ok(events.got.some((d) => d.atStart && !d.atEnd), "a start state was emitted");
    assert.ok(events.got.some((d) => d.atEnd && d.stuck), "an end state was emitted");
  },

  "re-init is idempotent": async ({ page, assert }) => {
    await page.eval(() => Castanet.init(document));
    await scrollUp(page, "scroller-basic-viewport");
    await page.click("#scroller-basic-end");
    await until(page, () => document.getElementById("scroller-basic-end").dataset.active === "false", "did not scroll back");
    assert.ok(await atEnd(page, "scroller-basic-viewport"));
  },

  "chat demo: sending anchors the message and the reply streams below": async ({ page, assert }) => {
    await page.click("#chat-input");
    await page.type("Status?");
    await page.press("Enter");
    await page.until(() => document.querySelectorAll("#chat-content [data-scroll-anchor]").length === 1);
    await page.until(() => {
      const it = document.querySelector("#chat-content [data-scroll-anchor]").getBoundingClientRect();
      const vp = document.getElementById("chat-viewport").getBoundingClientRect();
      return Math.abs(it.top - (vp.top + 16)) <= 2;
    }, { message: "sent message not anchored at the top" });
    const text = await page.eval(() => document.querySelector("#chat-content [data-scroll-anchor] [data-slot=bubble-content]").textContent);
    assert.equal(text, "Status?");
  },
};
