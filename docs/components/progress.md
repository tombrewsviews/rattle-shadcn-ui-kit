# Progress

Displays an indicator showing the completion progress of a task, typically displayed as a progress
bar. Port of shadcn/ui `progress` (new-york-v4), with Radix Progress's attributes. **Port path A**
(HTML + CSS), plus an optional few lines of JS.

```rust
use castanet::progress::Progress;

Progress::new().value(66.0).aria("label", "Upload").render();
Progress::new().value(3.0).max(8.0).aria("label", "Steps").render();
Progress::new().aria("label", "Loading").render();   // indeterminate
```

```js
Castanet.progress.set(document.getElementById("upload"), 80);   // live update
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Progress` | `progress::Progress` | `<div role="progressbar">` | `progress` |
| (Radix `Indicator`, rendered by `Progress`) | — | `<div>` | `progress-indicator` |

Builders: `.value(f64)`, `.max(f64)` (default 100), plus the common `.id .class .attr .data .aria`.
`render()` takes no children. `get_value()`, `get_max()`, `state()` expose the effective values.

| Value | `data-state` |
|---|---|
| none, NaN, `< 0` or `> max` | `indeterminate` (no `aria-valuenow`, no `data-value`) |
| `== max` | `complete` |
| otherwise | `loading` |

## Behaviour and JS

- Radix's ARIA: `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext="N%"`
  (rounded), and `data-state`, `data-value`, `data-max` on root and indicator.
- `Castanet.progress.set(el, value, max?)` updates all of that in place and emits
  `castanet:value-change` `{ value, max }`. `null`/out of range → indeterminate.
- On init the script re-applies the indicator transform through the CSSOM, so the bar renders where a
  CSP blocks inline `style` attributes.

## Accessibility

Give every bar a name: `.aria("label", …)` or `.aria("labelledby", id)`.

## Differences from shadcn

- The transform is computed from `value / max` (shadcn uses `100 - value`, which ignores `max`).
- No indeterminate animation (shadcn has none either; the bar is empty).
