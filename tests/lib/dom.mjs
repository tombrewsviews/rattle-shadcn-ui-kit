// Page-side helpers for component tests. Each takes a tests/lib/chrome.mjs Page.

/** A short description of document.activeElement: its id, else role + text. */
export function focused(page) {
  return page.eval(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return "body";
    if (a.id) return "#" + a.id;
    return `${a.getAttribute("role") || a.tagName.toLowerCase()}:${(a.textContent || "").trim().replace(/\s+/g, " ")}`;
  });
}

/** The text of the focused element (trimmed, whitespace collapsed). */
export function focusedText(page) {
  return page.eval(() => (document.activeElement?.textContent || "").trim().replace(/\s+/g, " "));
}

/** An attribute of the first element matching `selector` (null if missing). */
export function attr(page, selector, name) {
  return page.eval((s, n) => document.querySelector(s)?.getAttribute(n) ?? null, selector, name);
}

/** Bounding rect of the first element matching `selector`. */
export function rect(page, selector) {
  return page.eval((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect();
    return r ? { top: r.top, left: r.left, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null;
  }, selector);
}

/** Computed style property of the first element matching `selector` (optionally a pseudo-element). */
export function style(page, selector, prop, pseudo = null) {
  return page.eval((s, p, ps) => {
    const el = document.querySelector(s);
    return el ? getComputedStyle(el, ps).getPropertyValue(p) : null;
  }, selector, prop, pseudo);
}

/** True if the popover / dialog matching `selector` is shown. */
export function isShown(page, selector) {
  return page.eval((s) => {
    const el = document.querySelector(s);
    if (!el) return false;
    if (el.tagName === "DIALOG") return el.open;
    return el.matches(":popover-open");
  }, selector);
}

/** The accessible name Chrome computes for the first element matching `selector` ("" if none). */
export async function axName(page, selector) {
  await page.send("DOM.enable");
  await page.send("Accessibility.enable");
  const { root } = await page.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await page.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  if (!nodeId) throw new Error(`axName: no element matches ${selector}`);
  const { nodes } = await page.send("Accessibility.getPartialAXTree", { nodeId, fetchRelatives: false });
  return nodes[0]?.name?.value ?? "";
}
