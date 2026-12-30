# Checkbox

A control that allows the user to toggle between checked and not checked. Port of shadcn/ui
`checkbox` (new-york-v4). **Port path A**: a native `<input type="checkbox">`, plus a small
state-mirroring script (`js/checkbox.js`).

```rust
use castanet::checkbox::Checkbox;
use castanet::label::Label;
use castanet::layout::{Gap, Inline};
use castanet::text;

Inline::new().gap(Gap::Md).render(&[
    Checkbox::new().id("terms").name("terms").checked(true).render(),
    Label::new().for_id("terms").render(&text("Accept terms and conditions")),
].concat());
Checkbox::new().aria("label", "Select all").indeterminate(true).render();
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Checkbox` (Radix `Checkbox.Root`) | `checkbox::Checkbox` | `<input type="checkbox" role="checkbox">` (void) | `checkbox` |
| `CheckboxIndicator` + `CheckIcon` | none: the input's `::after` | | (`checkbox-indicator`) |

Builders: `.name()`, `.value()` (default `on`), `.checked(bool)`, `.indeterminate(bool)`,
`.disabled(bool)`, `.required(bool)`, `.invalid(bool)`, plus the common builders. `render()`.

The input carries `class="cn-checkbox peer"` (shadcn's `peer`, so a following `Label` dims when
it is disabled), and Radix's `data-state="checked|unchecked|indeterminate"`, plus `data-disabled`.

## Behaviour and keyboard

Native: click, a click on its `<label>`, and Space toggle it; it submits with its form and
validates `required`, all without JS. Enter does nothing (as in Radix). The script:

- keeps `data-state` in sync on `change`, on form `reset` and after the browser restores form
  state; selectors outside the checkbox use it (Field's choice card highlights with
  `has-data-[state=checked]`);
- turns a server-rendered `data-state="indeterminate"` into the `indeterminate` property
  (`aria-checked="mixed"` to assistive tech); a click clears it and checks the box, as Radix.

Code that sets `.checked` itself should dispatch a `change` event so `data-state` follows.

## Events

`castanet:checked-change` (bubbles, `detail.checked`) on every user toggle.

## Accessibility

Native checkbox semantics (`role="checkbox"` is stated explicitly only because shadcn's Field
selects on `[role=checkbox]`). Name it with a `<label for>` or `.aria("label", ..)`.

## Differences from shadcn

- A native input instead of Radix's `<button role="checkbox">` + hidden input: forms, validation
  and label clicks need no script. The CSS therefore keys the checked look on `:checked`
  (upstream's `data-[state=checked]:` → `checked:`), so it stays right even without JS.
- The indicator is a pseudo-element: Lucide's `check` (stroke 2, round caps) drawn as a
  `clip-path` polygon, 14px, `currentColor`. A clip-path needs no image, so a strict CSP
  `img-src` doesn't block it.
- Indeterminate shows the check icon on an unfilled box, exactly as upstream does (its
  indicator renders for both states and only `checked` gets the primary fill).

## Shared helpers

`Castanet.syncChecked(selector, onChange)` (`js/00-core.js`) mirrors the native state into
`data-state` on change, reset and init; `js/switch.js` and `js/radio_group.js` use it too.

