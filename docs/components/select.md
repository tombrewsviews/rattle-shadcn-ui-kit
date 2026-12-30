# Select

Displays a list of options for the user to pick from, triggered by a button. Port of shadcn/ui
`select` (new-york-v4, Radix Select). **Port path C:** the content is a `popover="manual"` listbox
in the top layer; `js/select.js` places it (item-aligned over the trigger, or popper), handles
pointer, keyboard and typeahead, and keeps a hidden `<input>` in step for forms.

```rust
use castanet::select::{Content, Group, Item, Label, Select, Separator, Trigger, Value};
use castanet::text;

Select::new().name("fruit").value("banana").render(&[
    Trigger::new().attr("style", "width:180px").render(&Value::new().placeholder("Select a fruit").render("")),
    Content::new().render(&Group::new().render(&[
        Label::new().render(&text("Fruits")),
        Item::new().value("apple").render(&text("Apple")),
        Item::new().value("banana").render(&text("Banana")),
        Separator::new().render(),
        Item::new().value("grapes").disabled(true).render(&text("Grapes")),
    ].concat())),
].concat());
```

## Parts

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `Select` | `Select` | `<div>` (`display: contents`) + hidden `<input>` when named | `select` | `.name()`, `.value()`, `.disabled(bool)`, `.required(bool)`, `.form(id)` |
| `SelectTrigger` | `Trigger` | `<button role="combobox" aria-autocomplete="none">` + chevron | `select-trigger` | `.size(Size::Sm \| Default)`, `.disabled(bool)`, `.invalid(bool)` (`aria-invalid`) |
| `SelectValue` | `Value` | `<span>`; the script copies the selected item's text into it | `select-value` | `.placeholder(text)` |
| `SelectContent` | `Content` | `<div popover="manual" role="listbox">` + scroll buttons + viewport | `select-content` | `.position(Position::ItemAligned \| Popper)` (default item-aligned), `.side()`, `.align()`, `.side_offset(px)`, `.align_offset(px)` |
| `SelectGroup` | `Group` | `role="group"`, labelled by its `Label` | `select-group` | |
| `SelectLabel` | `Label` | `<div>` | `select-label` | |
| `SelectItem` | `Item` | `<div role="option">` + check indicator + `select-item-text` | `select-item` | `.value()`, `.disabled(bool)`, `.selected(bool)`, `.text_value()` (typeahead text) |
| `SelectSeparator` | `Separator` | `aria-hidden` `<div>`, `render()` | `select-separator` | |
| `SelectScrollUpButton` / `Down` | `ScrollUpButton` / `ScrollDownButton` | `aria-hidden` `<div>`, shown when the list overflows; `Content` renders them | `select-scroll-up-button` / `-down-button` | |

All class strings are copied verbatim from `select.tsx`; `data-state` (`open` / `closed`,
`checked` / `unchecked`), `data-side`, `data-placeholder`, `data-highlighted`, `data-disabled` follow Radix.

## Keyboard and pointer (WAI-ARIA select-only combobox)

| Where | Key / action | Result |
|---|---|---|
| trigger | Enter, Space, ↓, ↑, pointer down | open; focus the selected item (else the first) |
| trigger (closed) | printable characters | typeahead: select the matching item without opening |
| list | ↓ ↑ Home End | move focus (disabled items skipped, no wrap, as in Radix) |
| list | printable characters | typeahead (repeat a letter to cycle) |
| list | Enter, Space, click, pointer up after a drag | select, close, refocus the trigger |
| list | hover | focus the item under the pointer |
| list | Esc | close without changing the value |
| list | Tab | blocked (Radix) |
| anywhere | pointer down outside, window blur / resize | close |

**Item-aligned** (default): the selected item's text sits exactly over the trigger's value, and the
list is shifted/scrolled to stay inside the viewport (10px margin), like Radix. **Popper:** placed
with `Castanet.position` on `side`/`align`; sets `--radix-select-trigger-width/height`,
`--radix-select-content-available-height` and `-transform-origin`.

## Forms and events

With `.name()` a hidden `<input>` carries the value (and fires `change`). `.required(true)` blocks
submission while empty and sets `aria-invalid` on the trigger. On the root, bubbling:
`castanet:value-change` with `detail.value` and `detail.text`.

## Differences from shadcn

- Not a native `<select>`: Radix renders a custom listbox too (with a hidden native select for
  forms); Castanet uses a hidden `<input>` instead, and validates `required` by intercepting submit.
- `SelectValue` is filled by the script from the selected item (server-side `Value` children are
  shown until then). No `open`/`onValueChange` props: listen for the event.
- The item-aligned placement measures layout offsets rather than rects, so the open animation's
  zoom doesn't skew it.
