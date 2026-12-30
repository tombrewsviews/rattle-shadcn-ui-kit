# Command

Fast, composable command menu: a search input over a filtered, keyboard-navigable list. Port of
shadcn/ui `command` (new-york-v4, built on cmdk). **Port path C:** the list is server-rendered;
`js/command.js` filters and sorts it as you type (a port of cmdk's `command-score`), moves the
selection and reports choices. `Dialog` puts a Command in the kit's native `<dialog>`.

```rust
use castanet::command::{Command, Empty, Group, Input, Item, List, Separator, Shortcut};
use castanet::text;

Command::new().attr("style", "max-width:450px").render(&[
    Input::new().placeholder("Type a command or search...").render(),
    List::new().render(&[
        Empty::new().render(&text("No results found.")),
        Group::new().heading("Suggestions").render(&[
            Item::new().render(&text("Calendar")),
            Item::new().keywords(&["emoji"]).render(&text("Search Emoji")),
            Item::new().disabled(true).render(&text("Calculator")),
        ].concat()),
        Separator::new().render(),
        Group::new().heading("Settings").render(
            &Item::new().href("/profile").render(&format!("{}{}", text("Profile"), Shortcut::new().render(&text("⌘P")))),
        ),
    ].concat()),
].concat());

// Command palette: ⌘J / Ctrl+J toggles it; dialog::Trigger::new().target(id) also opens it.
castanet::command::Dialog::new().id("palette").shortcut('j').command(Command::new()).render(&list_html);
```

## Parts

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `Command` | `Command` | `<div cmdk-root tabindex="-1">` (+ sr-only `<label>` with `.label()`) | `command` | `.label()`, `.should_filter(bool)` (default true), `.looping(bool)`, `.vim_bindings(bool)` (default true), `.value()` (initially selected item) |
| `CommandDialog` | `Dialog` | `dialog::Dialog` + `dialog::Content` with sr-only header | `dialog` / `dialog-content` | `.title()` ("Command Palette"), `.description()`, `.show_close_button(bool)` (true), `.shortcut(char)`, `.command(Command)`; `render(children)` = the Command's children |
| `CommandInput` | `Input` | wrapper `<div>` + search icon + `<input role="combobox" aria-autocomplete="list">` | `command-input-wrapper` / `command-input` | `.placeholder()`, `.value()`, `.disabled(bool)`, `.name()`; `render()` |
| `CommandList` | `List` | `<div role="listbox">` + `cmdk-list-sizer` (`--cmdk-list-height`) | `command-list` | `.label()` (default "Suggestions") |
| `CommandEmpty` | `Empty` | `role="presentation"`, shown when nothing matches | `command-empty` | |
| `CommandGroup` | `Group` | heading + `role="group"` items | `command-group` | `.heading()`, `.value()`, `.force_mount(bool)` |
| `CommandItem` | `Item` | `<div role="option">`, `<a>` with `.href()` | `command-item` | `.value()` (default: the text), `.keywords(&[..])`, `.disabled(bool)`, `.force_mount(bool)`, `.href()` |
| `CommandShortcut` | `Shortcut` | `<span>` | `command-shortcut` | |
| `CommandSeparator` | `Separator` | `role="separator"`, hidden while searching | `command-separator` | `.always_render(bool)`; `render()` |

cmdk attributes (`cmdk-root`, `cmdk-item`, `cmdk-group-heading`, …) and states
(`data-selected`, `data-disabled`, `aria-selected`) match cmdk, so shadcn's selectors
(`**:[[cmdk-group-heading]]:…`) work verbatim.

## Keyboard and pointer

| Key / action | Result |
|---|---|
| typing | filter + sort by score (items, then groups); the best match is selected; Empty shows if none |
| ↓ ↑, Ctrl+N / Ctrl+J, Ctrl+P / Ctrl+K (vim bindings) | next / previous item (wraps with `.looping(true)`) |
| Home / End, ⌘↓ / ⌘↑ | first / last item |
| Alt+↓ / Alt+↑ | first item of the next / previous group |
| Enter, click | choose: `castanet:select` (cancelable); link items navigate |
| hover | select the item under the pointer |
| ⌘/Ctrl + shortcut (`Dialog.shortcut`) | toggle the dialog; opening clears the search and focuses the input |

Focus stays in the input; the selection is conveyed with `aria-activedescendant`.

## Events

On the item: `castanet:select` (`detail.value`; `preventDefault()` also stops a link). On the root:
`castanet:value-change` (`detail.value`, the selected item) and `castanet:search` (`detail.search`).

## Differences from shadcn

- `CommandDialog`'s sr-only header is rendered inside the `<dialog>` (shadcn puts it in the Radix
  Dialog outside `DialogContent`); it still labels the dialog. `.shortcut()` is a Castanet extra
  replacing the page's own `useEffect` key handler in shadcn's example.
- No `filter`/`onValueChange` props: the built-in command-score filter; listen for the events.
