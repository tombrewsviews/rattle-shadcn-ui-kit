# Combobox

An input with a filtered list of suggestions: single value, or several shown as chips. Port of
shadcn/ui `combobox` (new-york-v4, built on Base UI Combobox and shadcn's input-group). **Port
path C:** the list is a `popover="manual"` element in the top layer; `js/combobox.js` filters it as
you type, highlights, selects, keeps hidden inputs and chips in step, and positions the popup.

```rust
use castanet::combobox::{Chip, Chips, ChipsInput, Combobox, Content, Empty, Input, Item, List};
use castanet::text;

Combobox::new().name("framework").render(&[
    Input::new().placeholder("Select a framework").render(""),
    Content::new().render(&[
        Empty::new().render(&text("No items found.")),
        List::new().render(&[
            Item::new().value("next").render(&text("Next.js")),
            Item::new().value("svelte").disabled(true).render(&text("SvelteKit")),
            Item::new().value("remix").render(&text("Remix")),
        ].concat()),
    ].concat()),
].concat());

// Multiple, with chips: the Content anchors to the chips box.
Combobox::new().multiple(true).values(&["next"]).render(&[
    Chips::new().id("fw-chips").render(&[
        Chip::new().value("next").render(&text("Next.js")),
        ChipsInput::new().placeholder("Add framework").render(),
    ].concat()),
    Content::new().anchor("fw-chips").render(&list_html),
].concat());
```

## Parts

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `Combobox` | `Combobox` | `<div>` (`display: contents`) + hidden inputs + value template | `combobox` | `.name()`, `.value()`, `.values(&[..])`, `.multiple(bool)`, `.disabled(bool)`, `.auto_highlight(bool)`, `.form(id)` |
| `ComboboxInput` | `Input` | input group: `<input role="combobox" aria-autocomplete="list">` + chevron button (+ clear) | `input-group` / `input-group-control` | `.placeholder()`, `.disabled(bool)`, `.invalid(bool)`, `.show_trigger(bool)` (true), `.show_clear(bool)` (false), `.trigger_label()`, `.clear_label()`, `.group_class()`; attrs go to the `<input>` |
| `ComboboxContent` | `Content` | `<div popover="manual">` | `combobox-content` | `.side()` (bottom), `.align()` (start), `.side_offset(px)` (6), `.align_offset(px)`, `.anchor(id)` |
| `ComboboxList` | `List` | `role="listbox"` | `combobox-list` | |
| `ComboboxItem` | `Item` | `role="option"` + check indicator | `combobox-item` | `.value()`, `.label()` (text for the input / chips; default the item text), `.disabled(bool)` |
| `ComboboxGroup` | `Group` | `role="group"` | `combobox-group` | |
| `ComboboxLabel` | `Label` | `<div>` | `combobox-label` | |
| `ComboboxCollection` | `Collection` | `display: contents` `<div>` | `combobox-collection` | |
| `ComboboxEmpty` | `Empty` | `role="status"`, shown when nothing matches | `combobox-empty` | |
| `ComboboxSeparator` | `Separator` | `role="separator"` | `combobox-separator` | |
| `ComboboxChips` | `Chips` | `<div>` + chip template | `combobox-chips` | `.remove_label()` |
| `ComboboxChip` | `Chip` | `<div>` + text + remove button | `combobox-chip` | `.value()`, `.show_remove(bool)`, `.remove_label()` |
| `ComboboxChipsInput` | `ChipsInput` | `<input role="combobox">` | `combobox-chip-input` | `.placeholder()`, `.disabled(bool)`; `render()` |
| `ComboboxTrigger` | `Trigger` | `<button aria-haspopup="listbox">` + chevron; `.button(Button)` / `.apply()` for the Button look | `combobox-trigger` | `.disabled(bool)` |
| `ComboboxValue` | `Value` | `<span>`, the selected label (trigger mode) | `combobox-value` | `.placeholder()` |
| `useComboboxAnchor` | `Content::anchor(id)` | | | |

State attributes follow Base UI: `data-open` / `data-closed` and `data-popup-open`, `data-highlighted`,
`data-selected`, `data-disabled`, `data-empty`, `data-side`; CSS variables `--anchor-width`,
`--available-height`, `--transform-origin`, so shadcn's class strings work verbatim.

## Keyboard and pointer (WAI-ARIA editable combobox with list autocomplete)

| Where | Key / action | Result |
|---|---|---|
| input | typing | open, filter (case- and accent-insensitive contains); with `.auto_highlight` highlight the first match |
| input | ↓ ↑ | open / move the highlight (disabled items skipped) |
| input | Home / End | first / last item (when open) |
| input | Enter | choose the highlighted item (single: closes; multiple: toggles, stays open) |
| input | Esc | close (again: nothing) |
| chips input | Backspace on empty | remove the last chip |
| chevron / trigger | click | toggle the list, focus the input |
| clear button | click | clear the value |
| list | hover | highlight; click chooses |
| anywhere | pointer down outside, focus leaving | close |

## Forms and events

With `.name()` hidden inputs carry the value(s) (and fire `change`). On the root, bubbling:
`castanet:value-change` with `detail.value` (single) and `detail.values` (all).

## Differences from shadcn

- shadcn positions a separate Base UI Positioner; here the popup element positions itself, so its
  `duration-100` must not animate `top`/`left` (`transition-property: none`; the enter/exit
  keyframes still run).
- `Content::anchor(id)` replaces `useComboboxAnchor`; without it the popup anchors to the input (or
  the trigger in trigger mode).
- Chips for values chosen later are cloned from a `<template>` rendered by `Chips`.
- Emptying the input of a single combobox clears its value.
- The input-group look is copied from shadcn's `input-group` class strings into `combobox.css`
  (the kit's `input_group` module could replace it).
