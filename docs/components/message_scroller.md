# Message Scroller

A chat transcript that starts at the newest message, follows new messages and streamed text while
you are at the bottom, and offers a jump back to the end. Port of shadcn/ui `message-scroller`
(new-york-v4). **Port path C** (`js/message_scroller.js`).

```rust
use castanet::message_scroller::{Button, Content, Direction, Item, MessageScroller, Viewport};

let items: String = messages.iter().map(|m| Item::new().render(m)).collect();
MessageScroller::new().attr("style", "height: 32rem").render(&format!("{}{}",
    Viewport::new().aria("label", "Conversation").render(&Content::new().render(&items)),
    Button::new().render()));            // "scroll to end", shown when scrolled up
Button::new().direction(Direction::Start).render();   // optional "scroll to start"
Item::new().scroll_anchor(true).render(&question);    // scrolled to the top when added
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `MessageScrollerProvider` | none (state lives on the element; see the JS API) | | |
| `MessageScroller` | `message_scroller::MessageScroller` | `<div>` | `message-scroller` |
| `MessageScrollerViewport` | `message_scroller::Viewport` | `<div role="region" tabindex="0" data-pending-scroll>` | `message-scroller-viewport` |
| `MessageScrollerContent` | `message_scroller::Content` | `<div role="log" aria-relevant="additions">` | `message-scroller-content` |
| `MessageScrollerItem` | `message_scroller::Item` | `<div>` (`data-scroll-anchor` with `.scroll_anchor(true)`) | `message-scroller-item` |
| `MessageScrollerButton` | `message_scroller::Button` | a `button::Button` (secondary, `icon-sm`) | `message-scroller-button` (+ `data-direction`, `data-active`) |
| `useMessageScroller*` | `Castanet.messageScroller` | | |

Builders: `Viewport::pending(false)` shows the viewport at once (scrolled to the top) instead of
hiding it until the script has scrolled to the end. `Button::direction(Direction::End|Start)`,
`.variant()`, `.size()`, `.label(text)` (the `sr-only` text, default "Scroll to end" / "Scroll to
start"), `.render()` (arrow icon + label) or `.render_with(children)`; `.button()` returns the
`Button`.

## Behaviour

- On load the viewport scrolls to the end, then `data-pending-scroll` is removed (it hides the
  viewport meanwhile; a CSS failsafe shows it after a second if the script never runs).
- While at the end ("stuck"), anything that makes the content grow (new items, streamed text,
  images loading) keeps it at the end, smoothly for added items (`data-autoscrolling` during the
  animation hides the scrollbar). Scrolling up by wheel, touch, keys or scrollbar unsticks it;
  scrolling back to the end sticks again.
- An item added with `data-scroll-anchor` is scrolled to the top of the viewport (the content gets
  a temporary bottom padding while the reply below it is shorter than the viewport).
- Buttons get `data-active="true"` while there is more to scroll their way (they fade and slide in
  with shadcn's transition) and are out of the tab order and `aria-hidden` otherwise.
- The bottom edge fades while there is more below (scroll-driven).

Keyboard: the viewport is focusable, so ↑ ↓ PageUp PageDown Home End scroll it natively; Tab reaches
an active button; Enter/Space on it scrolls (focus moves to the viewport when the button hides).

## JS API and events

```js
Castanet.messageScroller.scrollToEnd(el, smooth = true);
Castanet.messageScroller.scrollToStart(el, smooth = true);
Castanet.messageScroller.scrollToItem(el, item, smooth = true);
Castanet.messageScroller.isAtEnd(el);           // el: the root or anything inside it
root.addEventListener("castanet:scroll-state", (e) => e.detail); // { atStart, atEnd, stuck }
```

Append new items into the `Content` (e.g. from a fetch or a stream): the observers pick them up;
no re-init is needed. `Castanet.init(root)` for newly inserted scrollers is idempotent.

## Accessibility

- `Content` is `role="log"` (an implicit polite live region). `aria-relevant="additions"` announces
  new messages but not every streamed token; set `.attr("aria-busy", "true")` on the item while
  streaming if your reader still reads partial text.
- Name the viewport: `.aria("label", "Conversation")` (it is a `role="region"`, so the name is
  allowed and announced; upstream sets no role).

## Differences from shadcn

- The headless `@shadcn/react/message-scroller` package was not available to port from, so the
  behaviour is reimplemented from its documented contract (stick to end, scroll anchors, start/end
  buttons with `data-active`, `data-autoscrolling`, `data-pending-scroll`); edge-case details may
  differ (e.g. history loading at the top is left to the app: insert items and the scroll position
  is kept while unstuck).
- `scroll-fade-b` (a shadcn preset utility) is a plain-CSS utility in `css/index.css` (a
  scroll-driven mask), so the viewport's class string stays verbatim.
- `Content` gets `role="log"` and `Viewport` `role="region"`; upstream sets no role on these parts.
- `MessageScrollerButton`'s `render` prop maps to `.render_with(children)` / `.button()`.

## Shared helpers

- `arrow-down` is bundled as `icon::arrow_down()`.
- Proposed: a shared "Button with its own `data-slot`" pattern (attachment `Action` does the
  same locally).

