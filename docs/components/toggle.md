# Toggle

A two-state button that can be either on or off. Port of shadcn/ui `toggle` (new-york-v4).
**Port path C** (a few lines of `js/toggle.js` flip `aria-pressed`).

```rust
use castanet::toggle::{Size, Toggle, Variant};

Toggle::new().aria("label", "Toggle bold").render(&bold_icon);
Toggle::new().variant(Variant::Outline).size(Size::Sm).pressed(true).render(&text("Italic"));
Toggle::new().name("bold").render(&bold_icon);   // posts bold=on while pressed
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Toggle` | `toggle::Toggle` | `<button type="button" aria-pressed data-state="on\|off">` | `toggle` |
| `toggleVariants` | `toggle::Variant`, `toggle::Size` (shared with `toggle_group`) | | |

Builders: `.variant(Variant)`, `.size(Size)`, `.pressed(bool)` (Radix `defaultPressed`),
`.disabled(bool)`, `.name(n)` / `.value(v)` (Castanet extra, see below), common `.id .class .attr .data .aria`.

| `Variant` | `data-variant` | | `Size` | `data-size` | Box |
|---|---|---|---|---|---|
| `Default` | `default` | | `Sm` | `sm` | h-8, min-w-8 |
| `Outline` | `outline` | | `Default` | `default` | h-9, min-w-9 |
| | | | `Lg` | `lg` | h-10, min-w-10 |

## Behaviour

Click, Enter or Space (native button activation) flips `aria-pressed` and `data-state`; the
copied `data-[state=on]:bg-accent` classes style it. Event: `castanet:pressed-change`
(bubbling, `detail.pressed`). `Castanet.setPressed(el, bool)` sets it from script.

## Accessibility

`aria-pressed` per the APG toggle-button pattern. Icon-only toggles need `.aria("label", …)`.

## Differences from shadcn

- `.name()` / `.value()` (Castanet extra): a hidden `<input>` inside the button (valid HTML) posts
  `name=value` with the form while pressed, for server-rendered forms.
- CSS: variant and size rules use `:where([data-variant=…])` so the base string's state variants
  (`hover:`, `data-[state=on]:`) win over them, matching Tailwind's single-class-list order.
