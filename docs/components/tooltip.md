# Tooltip

A popup that displays information related to an element when the element receives keyboard focus
or the mouse hovers over it. Port of shadcn/ui `tooltip` (new-york-v4). **Port path B:** the
`popover` attribute (top layer) with `js/tooltip.js` for Radix's open/close rules, delays,
positioning with the arrow and dismissal.

```rust
use castanet::button::{Button, Size, Variant};
use castanet::tooltip::{Content, Tooltip, Trigger};
use castanet::{icon, text};

Tooltip::new().render(&[
    Trigger::new()
        .apply(Button::new().variant(Variant::Ghost).size(Size::Icon).aria("label", "Add"))
        .render(&icon::plus().render()),
    Content::new().render(&text("Add to library")),
].concat());
```

Wrap a group in a `Provider` to change the delay: `Provider::new().delay_duration(500).render(&toolbar)`.

## Parts

| shadcn | Castanet | Element | `data-slot` | Builders |
|---|---|---|---|---|
| `TooltipProvider` | `tooltip::Provider` | `<div>` (`display: contents`), optional | `tooltip-provider` | `.delay_duration(ms)` (default 0, as shadcn), `.skip_delay_duration(ms)` (default 300) |
| `Tooltip` | `tooltip::Tooltip` | `<div>` (`display: contents`) | `tooltip` | `.delay_duration(ms)` (overrides the provider), `.disable_hoverable_content(bool)` |
| `TooltipTrigger` | `tooltip::Trigger` | `.apply(Button)` or a plain `<button>`; `.span(true)`: `<span tabindex="0">` | `tooltip-trigger` (plain) | `.span(bool)` |
| `TooltipContent` | `tooltip::Content` | `<div popover="manual" role="tooltip">` + the arrow | `tooltip-content` | `.side(Side)` (default top), `.align(Align)` (default center), `.side_offset(px)` (default 0), `.align_offset(px)`, `.hidden(bool)` |
| Radix `Tooltip.Arrow` | inside `Content` | `<span class="cn-tooltip-arrow-wrapper"><svg class="cn-tooltip-arrow">` | | shadcn's rotated-square arrow |
| Radix `Tooltip.Portal` | none | | | the top layer is the portal |

Without a `Provider`, tooltips use shadcn's provider defaults (0 ms delay, 300 ms skip delay).

A disabled button gets no pointer or focus events, so give it a wrapper trigger as shadcn's docs
do: `Trigger::new().span(true).render(&Button::new().disabled(true).render(..))`.

## Behaviour

As Radix Tooltip:

| Action | Result |
|---|---|
| mouse/pen moves over the trigger | opens after the delay: `data-state="delayed-open"`; within the skip delay after another tooltip closed: at once, `"instant-open"` |
| keyboard focus on the trigger | opens at once (`"instant-open"`); focus from a pointer press does not open it |
| pointer leaves the trigger | closes, unless it travels onto the tooltip (Radix's grace area: the hull of the exit point and the tooltip); `disable_hoverable_content(true)` closes at once |
| blur, click or pointer press on the trigger, Esc, scrolling an ancestor of the trigger | closes |
| another tooltip opens | this one closes (one at a time) |
| `Content::hidden(true)` | never opens (shadcn's sidebar hides menu tooltips this way while expanded) |

The content is placed `side_offset + 10` px from the trigger (Radix adds the arrow's height) and
flips/clamps like the [Popover](popover.md); the arrow points at the trigger's centre.
`data-state="closed"` plays shadcn's exit animation before the popover is hidden.

Events on the content: `castanet:open`, `castanet:close` (`detail.trigger`).

## Accessibility

The content is `role="tooltip"` and the trigger's `aria-describedby` (set by the JS, kept while
closed), as in the WAI-ARIA APG tooltip pattern; Esc dismisses it without moving focus. Icon-only
triggers still need their own `aria-label`: a tooltip describes, it doesn't name.

## Differences from shadcn

- Radix renders a visually hidden copy of the content with `role="tooltip"`; Castanet puts the
  role on the visible content (always in the DOM, so `aria-describedby` works while closed).
- `Trigger::span(true)` replaces `asChild` + `<span tabIndex={0}>`.
- The trigger mirrors the tooltip's `data-state` (`closed`, `delayed-open`, `instant-open`), as
  Radix's TooltipTrigger, unless it has a state of its own: it opens a menu or popover
  (`aria-haspopup`), or it was rendered with another `data-state` (a Checkbox's `checked`, a
  Toggle's `on`, …). Then it keeps its own, as Radix's `asChild` prop merging does. To use a
  control that isn't a Button as the trigger, put `data-castanet-trigger="tooltip"` on it.
- No `open` / `onOpenChange` / `aria-label` props on the content.

## Shared helpers

`Castanet.floating` (`js/00-core.js`): show, animate out and hide; shared with the popover, the
hover card and the menus. Proposed: the grace-area geometry (`hull`, `inPolygon`) in
`js/tooltip.js` could also serve the menus' submenu pointer intent.

