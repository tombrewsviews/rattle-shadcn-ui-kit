# Sonner

An opinionated toast component. Port of shadcn/ui `sonner` (new-york-v4), the `Toaster` that wraps
the `sonner` library. **Port path C** (`js/sonner.js` reimplements sonner's behaviour and styles).

```rust
use castanet::button::{Button, Variant};
use castanet::sonner::{Toast, Toaster, Trigger, Type};
use castanet::text;

// Once per page, e.g. at the end of <body>:
let toaster = Toaster::new().render();

// A button that shows a toast (no script of your own):
Trigger::new("Event has been created")
    .description("Sunday, December 03, 2023 at 9:00 AM")
    .action("Undo")
    .apply(Button::new().variant(Variant::Outline))
    .render(&text("Show Toast"));

// A flash message after a redirect, shown on load:
Toast::new("Profile saved").kind(Type::Success).render();
```

```js
Castanet.toast("Event has been created", { description: "…", action: { label: "Undo", onClick() {} } });
Castanet.toast.success("Saved");  // .info .warning .error .loading .message
const id = Castanet.toast.loading("Uploading…");
Castanet.toast.success("Uploaded", { id });          // same id: replaced in place
Castanet.toast.promise(fetch("/api"), { loading: "Loading…", success: (r) => "Done", error: "Failed" });
Castanet.toast.dismiss(id);                           // or dismiss() for all
```

## Parts

| shadcn | Castanet | Renders |
|---|---|---|
| `Toaster` | `sonner::Toaster` | `<section data-castanet-toaster aria-label="Notifications alt+T" aria-live="polite">` with `<ol data-sonner-toaster class="cn-toaster toaster group">` and the icon `<template>`s |
| sonner's `toast()` | `Castanet.toast` (JS), `sonner::Trigger` (click), `sonner::Toast` (server) | `<li data-sonner-toast data-type …>` with `[data-icon]`, `[data-content]` (`[data-title]`, `[data-description]`), `[data-cancel]`, `[data-action]`, `[data-close-button]` |

**Toaster** builders (sonner's props): `.position(Position)` (`TopLeft`, `TopCenter`, `TopRight`,
`BottomLeft`, `BottomCenter`, `BottomRight` = default), `.expand(bool)`, `.rich_colors(bool)`,
`.close_button(bool)`, `.invert(bool)`, `.visible_toasts(n)` (3), `.duration(ms)` (4000),
`.gap(px)` (14), `.offset(css)` (`24px`), `.mobile_offset(css)` (`16px`), `.label(text)`
("Notifications"), `.dir("ltr"|"rtl")`.

**Toast / Trigger** options: `.kind(Type)` (`Default`, `Success`, `Info`, `Warning`, `Error`,
`Loading`), `.description(text)`, `.action(label)`, `.action_href(url)` (the action becomes a
link), `.cancel(label)`, `.duration(ms)`, `.persistent()` (`Infinity`), `.close_button(bool)`,
`.dismissible(bool)`, `.important(bool)`, `.toast_id(id)`. All text is escaped. `Trigger::apply(Button)`
puts the `data-castanet-toast` / `data-toast-*` attributes on a button; `.attributes()` returns
them for any element; `.render(children)` is a plain `<button>`.

JS options: `description`, `type`, `id`, `duration`, `action { label, onClick(e), href }`,
`cancel { label, onClick(e) }`, `closeButton`, `richColors`, `invert`, `dismissible`, `important`,
`onDismiss(t)`, `onAutoClose(t)`, `className`. Title and description are set as text, never HTML;
an action `href` with a `javascript:`, `vbscript:` or `data:` scheme becomes `#` (as `safe_url`).

## Behaviour (as sonner)

- The newest toast is in front; up to `visible_toasts` stack behind it, each lifted by the gap and
  scaled down 5%. Hovering the stack expands it (or always, with `expand`); it collapses when the
  pointer leaves.
- Each toast closes after its duration; timers pause while the stack is expanded, while a pointer
  is pressed on it and while the tab is hidden. `loading` toasts stay until updated.
- The action button runs `onClick` and fires `castanet:toast-action` (cancelable); unless either
  is prevented, the toast closes. Cancel closes it (`castanet:toast-cancel`).
- Swipe (pointer drag) towards the toaster's edges dismisses past 45px or a quick flick; other
  directions are dampened and spring back.
- Entering, leaving and restacking use sonner's transitions (400ms), driven by `data-mounted`,
  `data-removed`, `data-front`, `data-expanded`, `data-swipe-out`.
- Rich colours, invert, RTL and the < 600px full-width layout follow sonner's stylesheet.

Keyboard: **Alt+T** focuses the toaster and expands it; **Tab** moves through the toasts (each is
focusable) and their buttons; **Esc** collapses the stack (focus that was in a toast behind the
front one moves to the front toast, since the others become `inert`). When a focused toast closes, focus moves
to the next toast, or back to where it was before entering the toaster.

Events (bubbling, from the trigger that made the toast if it is still in the page, else from the
toast): `castanet:toast-action` (cancelable), `castanet:toast-cancel`, `castanet:toast-dismiss`
`{ id, reason: "auto" | "close" | "action" | "cancel" | "swipe" | "api" }`.

## Accessibility

- The section is a polite live region labelled "Notifications alt+T"; each toast is a
  `role="status"` (`aria-live="assertive"` with `important`).
- Toasts hidden behind the front one (collapsed, or beyond `visible_toasts`) are `inert`, so Tab
  never lands on an invisible toast.
- The close button is labelled "Close toast".

## Differences from shadcn

- shadcn wraps the `sonner` React library; here its styles (`css/components/sonner.css`, keyed on
  sonner's data attributes) and behaviour (`js/sonner.js`) are reimplemented. shadcn's own
  additions are verbatim: `toaster group`, the `--normal-*` / `--border-radius` theme mapping and
  its icon set (Lucide circle-check, info, triangle-alert, octagon-x, loader-circle with
  `animate-spin`, all `size-4`).
- The theme follows the page (`.dark` or the system preference) rather than a `theme` prop;
  `data-sonner-theme` is kept in sync for parity.
- The stack also expands while keyboard focus is inside it (sonner only expands on hover), and
  hidden toasts are `inert`, so keyboard users don't tab into invisible toasts.
- Not ported: `toast.custom` / JSX toasts, `unstyled`, per-toast `position`, multiple toasters with
  `toasterId`, the default loading bars (shadcn replaces them with its spinner icon anyway).
- Server-side flash toasts (`sonner::Toast`) and declarative triggers (`sonner::Trigger`) are
  Castanet additions for apps without client code.

## Shared helpers

- `octagon-x` is bundled as `icon::octagon_x()`.
- Action links go through `Castanet.safeUrl` (`js/00-core.js`), the JS twin of `safe_url`.

