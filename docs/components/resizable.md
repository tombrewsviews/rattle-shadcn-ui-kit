# Resizable

Accessible resizable panel groups and layouts with keyboard support. Port of shadcn/ui
`resizable` (new-york-v4), which wraps react-resizable-panels. **Port path C**
(`js/resizable.js`: pointer drag + WAI-ARIA window splitter keyboard).

```rust
use castanet::resizable::{Handle, Panel, PanelGroup};
use castanet::Orientation;

let g = PanelGroup::new().orientation(Orientation::Vertical);
g.render(&[
    Panel::new().default_size(25.0).min_size(10.0).render(&header),
    g.handle().with_handle(true).label("Resize header").render(),
    Panel::new().default_size(75.0).render(&content),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `ResizablePanelGroup` | `resizable::PanelGroup` | `<div aria-orientation>` | `resizable-panel-group` |
| `ResizablePanel` | `resizable::Panel` | `<div style="flex: <size> 1 0px">` | `resizable-panel` |
| `ResizableHandle` | `resizable::Handle` | `<div role="separator" tabindex="0">` (+ grip) | `resizable-handle` |

`PanelGroup`: `.orientation()` (react-resizable-panels `direction`; default horizontal), `.handle()`
(a `Handle` with the right `aria-orientation` for this group). `Panel` (all in percent):
`.default_size()`, `.min_size()` (0), `.max_size()` (100), `.collapsible(bool)`, `.collapsed_size()`
(0). Panels without a default size share the rest. `Handle`: `.with_handle(bool)` (the grip),
`.disabled(bool)`, `.label(text)`, `.group_orientation()`.

## Behaviour and keyboard

- Drag a handle to resize the two panels beside it, clamped to their min/max. A collapsible panel
  dragged below half its min snaps to its collapsed size.
- Focused handle: ← → (side by side) or ↑ ↓ (stacked) by 10%; Home / End set the panel before the
  handle to its min (collapsed size if collapsible) / max; Enter collapses or restores it.
- `aria-valuenow/-valuemin/-valuemax/-controls` describe the panel before the handle;
  `data-resize-handle-state` is `inactive|hover|drag` (as react-resizable-panels).
- Event on the group: `castanet:value-change`, `detail.layout` (array of percentages, fired after a
  drag or key). API: `Castanet.resizable(group).getLayout()` / `.setLayout([..])`.

## Differences from react-resizable-panels

- No layout persistence (`autoSaveId`): listen to `castanet:value-change` and render the sizes
  back with `default_size` if you need it. No pixel units, no cascading into panels beyond the two
  neighbours of a handle, no `onCollapse`/`onExpand` callbacks.
- Cursor, `touch-action: none` and `user-select: none` on handles are CSS rules here (the library
  sets them inline / globally).
