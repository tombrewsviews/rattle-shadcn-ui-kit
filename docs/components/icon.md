# Icon (Castanet module)

[Lucide](https://lucide.dev) icons as inline SVG (ISC; the Feather-derived ones also MIT). The
markup matches `lucide-react`: `class="lucide lucide-<name>"`, 24×24 viewBox, `stroke="currentColor"`,
stroke width 2, `aria-hidden="true"`.

```rust
use castanet::icon::{self, Icon};

icon::check().render();
icon::x().size(16).class("text-muted-foreground").render();
icon::search().label("Search").render();                       // role="img" aria-label="Search"
Icon::custom("star", "<path d=\"M11.525 2.295 …\"/>").render();  // any Lucide icon by its paths
```

Bundled (68): `app_window`, `archive`, `arrow_down`, `arrow_left`, `arrow_right`, `arrow_up`,
`arrow_up_down`, `arrow_up_right`, `badge_check`, `bell`, `bold`, `bookmark`, `calculator`,
`calendar`, `check`, `chevron_down`, `chevron_left`, `chevron_right`, `chevron_up`,
`chevrons_up_down`, `circle`, `circle_alert`, `circle_check`, `circle_fading_plus`, `circle_help`,
`cloud`, `code`, `command`, `copy`, `credit_card`, `file_text`, `folder`, `folder_code`,
`grip_vertical`, `house`, `inbox`, `info`, `italic`, `layout_grid`, `list`, `loader_circle`, `mail`,
`minus`, `moon`, `more_horizontal` (Lucide `ellipsis`), `octagon_x`, `panel_left`,
`panels_top_left`, `paperclip`, `pencil`, `plus`, `popcorn`, `refresh_cw`, `rotate_ccw`, `search`,
`settings`, `shield_alert`, `slash`, `smile`, `sun`, `ticket`, `trash_2`, `triangle_alert`,
`underline`, `user`, `user_plus`, `user_round`, `x`. The path data is in constants of the same name
in capitals (`icon::CHECK`). Paths are from Lucide 1.96.0 (lucide-static), copied verbatim.

Builders: `.size(px)` (width/height; it also opts out of shadcn's `[&_svg:not([class*='size-'])]:size-4`
default), `.stroke_width(w)`, `.label(text)` (an icon with meaning), `.aria_hidden(bool)`, `.class()`,
`.attr()`. `render()` returns the `<svg>`.

Components size their icons with shadcn's own rules (`size-4` inside buttons and menu items),
so `icon::x().render()` is usually all you need.
