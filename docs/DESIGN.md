# Castanet UI: design (2026-12-30)

Castanet UI is an open-source UI kit for apps written in [Rattle](https://github.com/anthropics/rattle)
(`#![dialect(Rust)]`, server-rendered HTML). It ports **shadcn/ui** (new-york-v4 registry) component by
component, keeping shadcn's structure: the same component and sub-part names, variants, sizes and `data-slot`
values. Unofficial: not affiliated with shadcn or the authors of the other ported works.

This folder must stay **self-contained**: it will be moved to its own git repository. Nothing in it may
reference files outside `castanet-ui/`, the app or company it was extracted from, or any person or internal path.

## Why and goals

- A Rattle app gets a professional, consistent UI without React, Node or Tailwind at runtime.
- Anyone who knows shadcn finds the same components, parts and variants.
- Alignment, spacing, focus, interaction and animation are correct by construction (one control height,
  shared layout rules), so apps don't hand-tune CSS per page.

Non-goals: React parity for features that need a client runtime (react-hook-form, recharts, vaul drag);
a CSS framework for arbitrary utilities; a package manager.

## Decisions

1. **Crate.** A Rattle library crate `castanet`, root `src/lib.rt`, one module per shadcn component
   (`src/button.rt`, `src/dropdown_menu.rt`, …). Apps link it with the raw multi-crate
   `rattle build … castanet=<path>/src/lib.rt,core,access,alloc,os,std app=<app main>,…,castanet`
   (verified to work with the prebuilt toolchain; `rattle-run` can't add crates). `scripts/rattle` in this
   folder wraps that.
2. **API: builder structs, one per shadcn part.** shadcn `CardHeader` → `castanet::card::Header`.
   Each part has `new()`, the common builders `.id() .class() .attr(k, v) .data(k, v) .aria(k, v)`
   (values escaped), its variant/size/prop builders using enums (`Variant::Outline`), and
   `.render(children: &str) -> String` where `children` is trusted HTML. Text goes through
   `castanet::text()` (escaping). Builders that take text (labels, titles) escape it themselves. `asChild`
   becomes `.href(url)` (renders `<a>`) or a documented attribute helper. Shared plumbing lives in
   `src/core.rt` (`Attrs`, `esc`, `text`, `cn`, an exported `macro_rules!` that generates the common
   builders).
3. **Markup.** Every element carries shadcn's `data-slot`, plus `data-variant` / `data-size` /
   `data-state` / `data-orientation` / etc. where shadcn emits them, and a semantic class `cn-<slot>`
   (e.g. `cn-card-header`). Correct ARIA roles and attributes per WAI-ARIA APG.
4. **CSS.** Source `css/components/<component>.css` holds rules like
   `.cn-button { @apply <new-york-v4 base classes verbatim>; }` and
   `.cn-button[data-variant="outline"] { @apply …; }`, copied from the upstream `*.tsx` class strings.
   `scripts/build-css` compiles them once with the pinned Tailwind v4 CLI (+ tw-animate-css) into
   `src/assets/castanet.css`, which is **committed**: apps need no Tailwind or Node. The theme
   (`css/theme.css`) is shadcn's neutral base colour, light and dark (`.dark` on `<html>`, with a
   `prefers-color-scheme` fallback when no class is set), radius 0.625rem, all as CSS variables an app can
   override in its own stylesheet.
5. **JS.** `js/<component>.js` files (vanilla, no dependencies, CSP-safe: no inline handlers, no eval),
   concatenated by `scripts/build-js` into `src/assets/castanet.js` (committed). It auto-initialises on
   `DOMContentLoaded` and exposes `window.Castanet.init(root)` for re-initialising after the app swaps
   HTML in. It sets `data-state="open|closed"` the way Radix does, so the copied class strings
   (`data-[state=open]:animate-in` …) work. Native platform features first: `<dialog>`, the `popover`
   attribute, `<details>`; JS only for what they can't do (positioning, roving focus, typeahead, toasts,
   resizing). Reduced motion is handled once, in the kit's base layer: under
   `prefers-reduced-motion: reduce` every `data-slot` part's animations and transitions run in 0.01ms
   (so `animationend` still fires), except the Spinner.
6. **Assets in the crate.** `castanet::CSS` and `castanet::JS` are `include_str!` of the compiled files;
   apps serve them (e.g. at `/castanet/castanet.css`). Icons: `castanet::icon` holds the Lucide SVG paths
   the components need (ISC; the Feather-derived ones also MIT), plus `Icon::custom(paths)`.
7. **Layout extras (not shadcn, documented as Castanet extras).** `castanet::layout`: `Stack`, `Inline`
   and `Toolbar`, so apps align rows of controls correctly without utilities: every control is 36px
   (h-9) by default and 32px at `sm`; a row of fields aligns on the control boxes, not the labels; a
   field's description or error never shifts its control. Also optional status extensions
   (success/warning/info tokens, Badge/Alert variants), clearly marked non-shadcn.
8. **Safety.** Rattle panics abort the process: no `unwrap`, no indexing, no slicing in library code.
   Every attribute value and text is escaped once, at the builder.
9. **Demo and tests.** `demo/` is a small Rattle program that writes one static HTML page per component,
   showing every variant, size and state (`demo/out/`, served from disk). `tests/` drives headless Chrome
   over the demo pages: no console errors; keyboard and pointer behaviour of interactive components;
   **alignment checks** (in each `Toolbar`/`Inline` row, controls share height and vertical centre;
   label/control spacing is uniform); light and dark.
10. **Licence.** MIT for Castanet itself. `THIRD_PARTY_NOTICES.md` carries shadcn/ui (MIT), Lucide
    (ISC) and Feather (MIT), Tailwind CSS (MIT, its banner kept in the compiled CSS), tw-animate-css
    (MIT), and Radix/Base UI (MIT) where behaviour is ported from them, plus the libraries
    shadcn wraps whose behaviour or styles are reproduced (sonner, vaul, cmdk, command-score,
    React DayPicker, input-otp, react-resizable-panels, Embla Carousel, Recharts, date-fns; all MIT)
    and d3-shape (ISC) for the chart curves.

## Scope

All 62 new-york-v4 components. Port path per component follows
`docs/COMPONENTS.md` (A pure HTML+CSS, B native platform feature, C small JS). Substitutions:
`form` → `field` + server validation (documented, no module); `chart` → `ChartContainer` + `--chart-N`
tokens + a minimal server-side SVG bar/line helper; `drawer` → bottom sheet without drag-to-dismiss;
`direction` → documented `dir` attribute only.

## Approaches considered

- **Hand-written CSS keyed on data attributes**: zero tooling, but ~1,200 class tokens with structural
  variants (`has-[…]`, `group-data-[…]`) drift from shadcn. Rejected.
- **Emit raw Tailwind classes, compile per app**: exact shadcn parity, but every app needs Tailwind in its
  build, which Rattle apps don't have. Rejected.
- **Chosen: compile shadcn's own class strings once, into semantic `cn-*` classes** (the same split
  shadcn's newer `bases/` + `styles/style-*.css` system uses). Parity with upstream strings, no tooling for
  users, small HTML.

## Left to the builder

Exact module/part names for components shadcn names awkwardly in Rust; which Lucide icons are bundled;
the demo page layout; internal JS structure.
