# Chart

Beautiful charts. Port of shadcn/ui `chart` (new-york-v4). **Port path D** (substitute): shadcn's
chart layer is kept (config, container, style, tooltip and legend content) and recharts is
replaced by server-rendered SVG; `js/chart.js` adds the hover / keyboard tooltip.

```rust
use castanet::chart::{BarChart, ChartContainer, Config, Curve, Indicator, LineChart};

let config = Config::new()
    .color("desktop", "Desktop", "var(--chart-1)")
    .theme("mobile", "Mobile", "#60a5fa", "#93c5fd");          // light / dark
let months = ["January", "February", "March", "April", "May", "June"];

let bars = BarChart::new(&months)
    .series("desktop", &[186.0, 305.0, 237.0, 73.0, 209.0, 214.0])
    .series("mobile", &[80.0, 200.0, 120.0, 190.0, 130.0, 140.0])
    .x_tick_chars(3)              // tickFormatter={(v) => v.slice(0, 3)}
    .legend(true)
    .label("Visitors per month")
    .render(&config);
ChartContainer::new("visitors", &config).attr("style", "min-height:200px").render(&bars);

LineChart::new(&months).series("desktop", &desktop).curve(Curve::Natural)
    .indicator(Indicator::Line).render(&config);
```

## Parts

| shadcn | Castanet | Renders |
|---|---|---|
| `ChartConfig` | `chart::Config` | `.color(key, label, css)`, `.theme(key, label, light, dark)`, `.label(key, label)`, `.icon(key, html)` |
| `ChartContainer` | `chart::ChartContainer::new(id, &config)` | `<div data-slot="chart" data-chart="chart-<id>" class="cn-chart">` + `ChartStyle` + children |
| `ChartStyle` | `chart::ChartStyle` | `<style>`: `--color-<key>` on `[data-chart=…]` for light, `.dark` and the system preference, plus swatch rules; `.nonce()` for CSP |
| `ChartTooltip` + `ChartTooltipContent` | `chart::TooltipContent` | shadcn's tooltip markup: `.label()`, `.item(key, name, value)`, `.indicator(Dot \| Line \| Dashed)`, `.hide_label()`, `.hide_indicator()`, `.config_icons(&config)` |
| `ChartLegend` + `ChartLegendContent` | `chart::LegendContent` | shadcn's legend markup: `.keys(&[..])`, `.vertical_align(Top \| Bottom)`, `.hide_icon()`, `render(&config)` |
| recharts `BarChart` / `LineChart` / `AreaChart` | `chart::BarChart` / `LineChart` / `AreaChart` (Castanet extras) | SVG using recharts' class names |

Chart builders (all three): `.series(key, &values)`, `.grid(bool)` (on), `.x_axis(bool)` (on),
`.y_axis(bool)` (off), `.y_axis_width(px)` (40), `.x_tick_chars(n)`, `.tooltip(bool)` (on),
`.indicator(Indicator)`, `.hide_tooltip_label(bool)`, `.legend(bool)`, `.stacked(bool)`,
`.label(text)` (accessible name), plus `.id .class .attr .data .aria` on the wrapper.
`BarChart::radius(px)` (4). `LineChart::curve(Curve)` (`Natural` default, `Monotone`, `Linear`,
`Step`, the d3 curves recharts uses), `.dots(bool)`, `.stroke_width(px)`. `AreaChart::curve`.
Values are `f64`; missing, negative or non-finite values count as 0. `chart::format_number` is
`toLocaleString()` for en-US.

## How it renders

- Bars, dots, grid lines and tick labels use percentages of the plot area; lines and areas are
  drawn in a stretched inner SVG with `vector-effect: non-scaling-stroke`. The chart fills its
  container (shadcn's `aspect-video`, or your height) at any width, text at its real size, with
  no measuring script.
- The SVG carries recharts' classes and default attributes (`.recharts-cartesian-grid line
  [stroke='#ccc']`, `.recharts-cartesian-axis-tick text`, `.recharts-tooltip-cursor`,
  `.recharts-dot[stroke='#fff']` …), so the container's verbatim class string restyles them as in
  shadcn. Colours are `var(--color-<key>)` from `ChartStyle`.
- Value axis: 0 to a "nice" maximum with about five ticks, as recharts' default domain.

## Behaviour (`js/chart.js`)

- Hover: the category under the pointer gets its cursor (a muted band for bars, a line for line
  and area charts) and active dots, and its tooltip (pre-rendered per category as a `<template>`)
  appears 10px right of and below the pointer, flipping near the edges.
- Keyboard (recharts' accessibility layer): the chart wrapper is focusable (`tabindex="0"`,
  `role="group"`, `aria-label`); ← → (and ↑ ↓) move between categories, Home / End jump, Esc and
  blur hide the tooltip.
- `castanet:value-change` `{ index }` on the wrapper when the active category changes (`-1` hidden).

## Accessibility

- Every chart includes a visually hidden `<table class="sr-only">` with all values; the SVG itself
  is `aria-hidden`.
- Give each chart a `.label("…")`.

## Differences from shadcn

- recharts is replaced (DESIGN.md decision): bar (grouped, stacked), line and area charts only.
  Not available: pie, radar, radial, scatter, horizontal (`layout="vertical"`) bars, reference
  lines, brushes, animations on load, custom tick/tooltip formatter functions (format values
  before passing them, or render `TooltipContent` yourself).
- Stacked bars are drawn without corner radius (an SVG `<rect>` rounds all four corners).
- `ChartContainer` needs an explicit id (upstream generates one with `useId`).
- The tooltip content and legend parts have no `data-slot` upstream; Castanet gives them `cn-chart-*`
  classes. Their colour swatches get `--color-bg` / `--color-border` from `ChartStyle` rules
  (`[data-chart-key]`) instead of inline `style`, so they work under a CSP with a style nonce.
- Grouped bars use a gap of 4% of the category band instead of recharts' 4px.
