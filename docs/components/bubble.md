# Bubble

A chat bubble with variants, alignment and reactions. Port of shadcn/ui `bubble` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::bubble::{Align, Bubble, Content, Group, Reactions, Side, Variant};
use castanet::text;

Bubble::new().render(&Content::new().render(&text("Hi!")));
Bubble::new().variant(Variant::Secondary).align(Align::End)
    .render(&Content::new().render(&text("On my way")));
Bubble::new().variant(Variant::Outline)
    .render(&Content::new().button().render(&text("Show 3 more replies")));   // clickable
Bubble::new().render(&format!("{}{}",
    Content::new().render(&text("Ship it")),
    Reactions::new().side(Side::Top).aria("label", "Reactions: thumbs up").render("👍")));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `BubbleGroup` | `bubble::Group` | `<div>` | `bubble-group` |
| `Bubble` | `bubble::Bubble` | `<div>` (`group/bubble`) | `bubble` (+ `data-variant`, `data-align`) |
| `BubbleContent` | `bubble::Content` | `<div>`, `<button type="button">` with `.button()`, `<a>` with `.href()` | `bubble-content` |
| `BubbleReactions` | `bubble::Reactions` | `<div>` | `bubble-reactions` (+ `data-side`, `data-align`) |

| `Variant` (on `Bubble`) | Content |
|---|---|
| `Default` | `bg-primary`, primary foreground |
| `Secondary` | `bg-secondary` |
| `Muted` | `bg-muted` |
| `Tinted` | the primary hue at low chroma (`oklch(from var(--primary) …)`) |
| `Outline` | border + background |
| `Ghost` | no padding, background or corners; full width |
| `Destructive` | destructive at 10% (20% dark), destructive text |

`Bubble::align(Align::Start|End)` (default start; a bubble inside an end-aligned `Message` aligns
end by itself). `Reactions::side(Side::Top|Bottom)` (default bottom) and `.align(Align)` (default
end) place the pill over the bubble's edge (`-translate-y-3/4` / `translate-y-3/4`, `left-3` /
`right-3`). `Variant::ALL`, `Align::ALL`, `Side::ALL` list the values.

## Behaviour

- A bubble is at most 80% of its column wide (ghost: 100%); long words break.
- A `<button>` or `<a>` content gets the variant's hover colour and the focus ring
  (`focus-visible:ring-3 ring-ring/50`). Reactions holding buttons drop their own padding.

## Accessibility

- Emoji-only reactions need a name: `.aria("label", "Reactions: thumbs up, heart")`, or use
  buttons with `aria-label`s (`"Thumbs up, 3"`) and `aria-pressed` if they toggle.
- Use `.button()` / `.href()` for clickable bubbles; never a clickable `<div>`.

## Differences from shadcn

- `asChild` becomes `.button()` and `.href(url)`.
