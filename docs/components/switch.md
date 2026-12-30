# Switch

A control that allows the user to toggle between checked and not checked. Port of shadcn/ui
`switch` (new-york-v4). **Port path A**: a native `<input type="checkbox" role="switch">`, plus a
small script (`js/switch.js`).

```rust
use castanet::switch::{Size, Switch};
use castanet::label::Label;

Switch::new().id("airplane-mode").name("airplane").render();
Label::new().for_id("airplane-mode").render(&castanet::text("Airplane Mode"));
Switch::new().size(Size::Sm).checked(true).aria("label", "Notifications").render();
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Switch` (Radix `Switch.Root`) | `switch::Switch` | `<input type="checkbox" role="switch">` (void) | `switch` |
| `SwitchThumb` | none: the input's `::before` | | (`switch-thumb`) |

Builders: `.size(Size)`, `.name()`, `.value()`, `.checked(bool)`, `.disabled(bool)`,
`.required(bool)`, `.invalid(bool)`, plus the common builders. `render()`.

| `Size` | `data-size` | Track | Thumb |
|---|---|---|---|
| `Sm` | `sm` | 24 × 14 | 12 |
| `Default` | `default` | 32 × 18.4 | 16 |

Classes: `cn-switch peer group/switch` (shadcn's markers); `data-state="checked|unchecked"`.

## Behaviour and keyboard

Click, label click and Space toggle natively; **Enter** toggles too (added by the script, as on
Radix's button; it doesn't submit the form). The script keeps `data-state` in sync on change, form
reset and init. Emits `castanet:checked-change` (`detail.checked`).

## Differences from shadcn

- Native checkbox instead of Radix's `<button>` + hidden input (works in forms without JS). The
  CSS keys on `:checked` (`data-[state=checked]:` → `checked:`, `data-[state=unchecked]:` →
  `not-checked:`).
- The thumb is `::before`, with the thumb's class string prefixed `before:` and its
  `group-data-[size=X]/switch:` variants written as the root's own `data-[size=X]:`.
