# Castanet UI

> **Not currently maintained.** This repository is a published snapshot of the kit (v0.1.0). It is
> not actively maintained: issues and pull requests may not get a response, and there are no
> planned releases. Fork it if you want to build on it. It also depends on
> [Rattle](https://github.com/anthropics/rattle), itself a research preview, and on an unofficial
> prebuilt toolchain (see Quick start).

A UI kit for Rattle web apps: a port of [shadcn/ui](https://ui.shadcn.com)
(new-york-v4 style) with the same components, parts, variants and look. You write the markup in Rattle
with typed builders; the kit ships one compiled stylesheet and one small vanilla script, so your app
needs **no Tailwind, no Node and no bundler**.

```rust
use castanet::button::{Button, Variant};
use castanet::card::{Card, Content, Description, Header, Title};
use castanet::text;

let html = Card::new().render(&[
    Header::new().render(&[
        Title::new().render(&text("Delete project")),
        Description::new().render(&text("This cannot be undone.")),
    ].concat()),
    Content::new().render(&Button::new().variant(Variant::Destructive).render(&text("Delete"))),
].concat());
```

renders shadcn's markup with Castanet's semantic classes:

```html
<div class="cn-card" data-slot="card"><div class="cn-card-header" data-slot="card-header">…
<button class="cn-button" data-slot="button" data-variant="destructive" data-size="default" type="button">Delete</button>
```

Castanet is unofficial: it is not affiliated with or endorsed by shadcn or Anthropic.

## Status

Version 0.1.0. **All 59 component modules are ported**, each with its parts, CSS, behaviour (where
needed), a demo page, browser tests (light and dark) and a docs page; `direction` and `form` are
documentation only. See [docs/COMPONENTS.md](docs/COMPONENTS.md) for the full table and
[docs/components/](docs/components/) for each component.

| Group | Components |
|---|---|
| Forms | [button](docs/components/button.md), [checkbox](docs/components/checkbox.md), [field](docs/components/field.md) ([form](docs/components/form.md)), [input](docs/components/input.md), [input_group](docs/components/input_group.md), [input_otp](docs/components/input_otp.md), [label](docs/components/label.md), [native_select](docs/components/native_select.md), [radio_group](docs/components/radio_group.md), [slider](docs/components/slider.md), [switch](docs/components/switch.md), [textarea](docs/components/textarea.md) |
| Pickers | [calendar](docs/components/calendar.md), [combobox](docs/components/combobox.md), [command](docs/components/command.md), [select](docs/components/select.md) |
| Overlays | [alert_dialog](docs/components/alert_dialog.md), [dialog](docs/components/dialog.md), [drawer](docs/components/drawer.md), [hover_card](docs/components/hover_card.md), [popover](docs/components/popover.md), [sheet](docs/components/sheet.md), [tooltip](docs/components/tooltip.md) |
| Menus and navigation | [breadcrumb](docs/components/breadcrumb.md), [context_menu](docs/components/context_menu.md), [dropdown_menu](docs/components/dropdown_menu.md), [menubar](docs/components/menubar.md), [navigation_menu](docs/components/navigation_menu.md), [pagination](docs/components/pagination.md), [tabs](docs/components/tabs.md) |
| Display | [alert](docs/components/alert.md), [aspect_ratio](docs/components/aspect_ratio.md), [avatar](docs/components/avatar.md), [badge](docs/components/badge.md), [card](docs/components/card.md), [empty](docs/components/empty.md), [item](docs/components/item.md), [kbd](docs/components/kbd.md), [progress](docs/components/progress.md), [scroll_area](docs/components/scroll_area.md), [separator](docs/components/separator.md), [skeleton](docs/components/skeleton.md), [spinner](docs/components/spinner.md), [table](docs/components/table.md) |
| Structure | [accordion](docs/components/accordion.md), [button_group](docs/components/button_group.md), [carousel](docs/components/carousel.md), [collapsible](docs/components/collapsible.md), [resizable](docs/components/resizable.md), [sidebar](docs/components/sidebar.md), [toggle](docs/components/toggle.md), [toggle_group](docs/components/toggle_group.md) |
| Feedback and chat | [attachment](docs/components/attachment.md), [bubble](docs/components/bubble.md), [chart](docs/components/chart.md), [marker](docs/components/marker.md), [message](docs/components/message.md), [message_scroller](docs/components/message_scroller.md), [sonner](docs/components/sonner.md) |
| Castanet modules | `core`, [icon](docs/components/icon.md) (68 Lucide icons), [layout](docs/components/layout.md) (`Stack`, `Inline`, `Toolbar`), [direction](docs/components/direction.md) (docs only) |

## Quick start (for an app)

### 1. Link the crate

Castanet is a Rattle library crate rooted at `src/lib.rt`. Add it to your multi-crate `rattle build`
next to the standard crates, and list it as a dependency of your app crate. The prebuilt Rattle
toolchain is x86-64 Linux only: on macOS (or ARM Linux) run it in a `linux/amd64` Docker container.

The easiest way is `scripts/rattle link`, run **from your app's folder** (it mounts that folder in
the container at `/app`, the kit at `/work` and the toolchain at `/opt/rattle`; ROOT and OUT are
relative to your folder):

```sh
export RATTLE_TOOLCHAIN=/path/to/rattle-x86_64-linux    # holds bin/rattle and toolchain/steps/layout
cd my-app
/path/to/castanet-ui/scripts/rattle link app src/main.rt build/app
```

To write the command yourself: read `BIN`, `LIBRARY` and `DEPS` from the toolchain's
`toolchain/steps/layout` file, then map every crate in `LIBRARY` (comma separated) to its `.rti`
file `<toolchain>/toolchain/root/$BIN/library/<crate>/<crate>.rti`:

```sh
T=/path/to/rattle-x86_64-linux
BIN=$(sed -n 's/^BIN=//p' "$T/toolchain/steps/layout")
LIBRARY=$(sed -n 's/^LIBRARY=//p' "$T/toolchain/steps/layout")
DEPS=$(sed -n 's/^DEPS=//p' "$T/toolchain/steps/layout")
RTI=(); for c in ${LIBRARY//,/ }; do RTI+=("$c=$T/toolchain/root/$BIN/library/$c/$c.rti"); done

"$T/bin/rattle" build --unproved --crate-name app --output build/app \
  --library-crates "$LIBRARY" "${RTI[@]}" \
  castanet=/path/to/castanet-ui/src/lib.rt,$DEPS \
  app=src/main.rt,$DEPS,castanet
```

(Inside the container, use the container paths for `T` and the two crate roots.)

### 2. Serve the CSS and JS

The compiled assets are embedded in the crate:

| Constant | What | Serve at (suggestion) | Content-Type |
|---|---|---|---|
| `castanet::CSS` | the whole stylesheet (Tailwind preflight, theme, every component) | `/castanet/castanet.css` | `text/css; charset=utf-8` |
| `castanet::JS` | behaviour for interactive components | `/castanet/castanet.js` | `text/javascript; charset=utf-8` |
| `castanet::VERSION` | `"0.1.0"`: use it as a cache-busting query string | | |

```html
<html lang="en">
<head>
  <link rel="stylesheet" href="/castanet/castanet.css?v=0.1.0">
  <!-- In <head> and not deferred, so the saved theme is applied before the first paint.
       Components initialise on DOMContentLoaded. -->
  <script src="/castanet/castanet.js?v=0.1.0"></script>
</head>
```

If your app swaps HTML in after load, call `Castanet.init(element)`. It is idempotent, so elements
already initialised are skipped. Loading the script a second time is harmless (the bundle runs once).

**Content Security Policy.** The script is CSP-safe: no inline handlers, no `eval`, and the demo
pages run without any inline script (the test runner fails a page that has one), so
`script-src 'self'` is enough. A few parts also write a value into an inline `style` attribute,
which a strict `style-src` (without `'unsafe-inline'`) blocks. The script re-applies each of them
through the CSSOM, which CSP allows, so with the script loaded they work under
`default-src 'self'`: progress, slider, resizable, aspect ratio, toggle group `spacing` and
carousel item `basis`. Without JS under such a policy they fall back to their CSS defaults, and the
sidebar menu skeleton's random text width (cosmetic) always does. Styles you pass yourself with
`.attr("style", …)` need `style-src 'unsafe-inline'`; prefer a class in your own stylesheet.

### 3. Theming

- **Light/dark.** Put `class="dark"` (or `class="light"`) on `<html>`. With neither class, the
  system's `prefers-color-scheme` decides.
- **Theme toggle.** Any element with `data-castanet-theme-toggle` toggles light/dark, and
  `data-castanet-theme-set="light|dark|system"` sets one mode. The choice is saved in `localStorage`
  under `castanet.theme`. To use your own key, set it on `<html data-castanet-theme-key="myapp.theme">`.
  JS API: `Castanet.theme.get() / set(mode) / toggle() / resolved()`, and the event
  `castanet:theme-change`.
- **Colours and radius.** Every token is a CSS variable from shadcn's neutral theme (`--background`,
  `--primary`, `--radius`, …; see `css/theme.css`). Override them in your own stylesheet, loaded after
  Castanet's (components follow `--radius`; the scale `--radius-sm` … `--radius-4xl` is available
  for your own CSS, but overriding one of those doesn't restyle the components):

  ```css
  :root { --primary: oklch(0.55 0.2 260); --radius: 0.5rem; }
  .dark { --primary: oklch(0.7 0.15 260); }
  ```
- **Extras (not shadcn):** `--success`, `--warning` and `--info` (+ `-foreground`) status tokens.
- **Reduced motion.** Under `prefers-reduced-motion: reduce` every component's enter/exit
  animation and transition (menus, dialogs, popovers, tooltips, sheets, …) plays near-instantly,
  so close events still fire; the Spinner keeps turning. No app CSS needed.
- Tailwind's palette (`--color-blue-500` …) is **not** shipped as variables: the build inlines it.

### 4. Escaping rules

- Children passed to `.render(children)` are **trusted HTML**. Wrap user text in `castanet::text(s)`
  (HTML-escaped).
- Every attribute value set through a builder (`.id`, `.class`, `.attr`, `.data`, `.aria`, `.href`,
  `.placeholder`, …) is escaped for you. `.href`, and any URL attribute set with `.attr` (`href`,
  `xlink:href`, `formaction`, `action`, `data`, `poster`, `cite`, `ping`, `background`,
  `codebase`), turns `javascript:`, `vbscript:` and `data:` URLs into `#`; image sources (`.src`,
  `src`, `srcset`) do the same but keep `data:image/…` URLs. In JS, `Castanet.safeUrl(url)`
  applies the same rule.
- Attribute names are lower-cased (HTML ignores their case), so `.attr("ID", …)` sets the id and
  an override always replaces the part's default. Names that are not valid HTML names are dropped.

### 5. Layout helpers (Castanet extras)

`castanet::layout::{Stack, Inline, Toolbar}` lay out rows of controls so they line up on the
**control boxes**: labelled fields, unlabelled buttons, checkboxes and text in one `Toolbar` share one
baseline, and a field's description or error never moves its control. See
[docs/components/layout.md](docs/components/layout.md).

## Developing the kit

Maintainer tooling needs bash, Docker (the Rattle toolchain is x86-64 Linux only, so it runs in a
`linux/amd64` container), Node 20+ (CSS build and tests only) and Google Chrome (tests).

```sh
export RATTLE_TOOLCHAIN=/path/to/rattle-x86_64-linux   # the prebuilt toolchain folder (bin/rattle)

scripts/build-css          # css/ -> src/assets/castanet.css   (pinned Tailwind v4 CLI, tools/package.json)
scripts/build-js           # js/*.js -> src/assets/castanet.js
scripts/rattle check       # compile the library and run the Rust unit tests (tests/unit)
scripts/rattle build-demo  # compile demo/ and write demo/out/*.html
scripts/build              # all of the above except build-demo
scripts/test               # build-demo, then headless Chrome over every page, light and dark
scripts/test dialog        # ...only some pages
```

| Variable | Used by | Meaning |
|---|---|---|
| `RATTLE_TOOLCHAIN` | `scripts/rattle`, `scripts/build`, `scripts/test` | **Required.** The prebuilt Rattle toolchain folder (contains `bin/rattle` and `toolchain/steps/layout`). The scripts stop with a clear message if it is unset. |
| `RATTLE_IMAGE` | `scripts/rattle` | Docker image (default `debian:trixie-slim`). |
| `OUT` | `scripts/build-css`, `scripts/build-js` | Write the asset somewhere else instead of `src/assets/`. |
| `DEMO_OUT` | `scripts/test`, `tests/run.mjs` | Demo folder inside castanet-ui (default `demo/out`). |
| `SKIP_DEMO=1` | `scripts/test` | Reuse the existing demo pages. |
| `CHROME` | `tests/run.mjs` | Path to a Chrome/Chromium binary, if not in a standard place. |

`src/assets/castanet.css` and `castanet.js` are **committed** build outputs: rebuild them and commit
them with every CSS/JS change.

To add or port a component, follow [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

## Layout of this repository

```
src/            the Rattle crate: lib.rt, core.rt, icon.rt, layout.rt, one <component>.rt each
src/assets/     compiled castanet.css + castanet.js (committed; include_str! into the crate)
css/            index.css, theme.css, components/<component>.css (Tailwind @apply sources)
js/             00-core.js (registry + shared helpers), <component>.js
demo/src/       the demo program: main.rt, shell.rt, pages/<component>.rt
tests/          run.mjs (headless Chrome), <component>.test.mjs, lib/, unit/ (Rust unit tests)
scripts/        rattle, build-css, build-js, build, test
tools/          package.json pinning the CSS build tools (node_modules is not committed)
docs/           DESIGN.md, COMPONENTS.md, CONVENTIONS.md, components/<component>.md
```

## Licence

MIT, see [LICENSE](LICENSE). Castanet contains work derived from shadcn/ui (MIT), Lucide (ISC),
Feather (MIT), Tailwind CSS (MIT), tw-animate-css (MIT), Radix UI (MIT), Base UI (MIT), sonner
(MIT), vaul (MIT), cmdk (MIT), command-score (MIT), React DayPicker (MIT), date-fns (MIT),
input-otp (MIT), react-resizable-panels (MIT), Embla Carousel (MIT), Recharts (MIT) and d3-shape
(ISC); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the licence texts. The compiled
`castanet.css` and `castanet.js` carry a banner naming the bundled works; keep it, and ship the
notices file with any redistribution of the crate.
