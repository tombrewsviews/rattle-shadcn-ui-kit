# Conventions: adding or porting a component

This is the recipe for porting one shadcn/ui component. Several contributors (or agents) port components
**in parallel**, so the rule that matters most is this:

> **Touch only your component's files.** Every shared file (lib.rt, index.css, the page list, the test
> runner) already lists every component. You never need to edit them.

Read first: `docs/DESIGN.md` (binding decisions), your row in `docs/COMPONENTS.md` (parts and port
path), and the upstream source `ui/<kebab-name>.tsx` from shadcn/ui new-york-v4. The reference
components are the pattern to copy:

| Port path | Reference | Look at |
|---|---|---|
| A: HTML + CSS | `button` (variants, sizes, `.href`), `card` (many plain parts, `div_part!`), `field` (many parts, conditional markup) | `src/button.rt`, `src/card.rt`, `src/field.rt` |
| B: native platform feature | `dialog` (native `<dialog>` + `Castanet.modal`) | `src/dialog.rt`, `css/components/dialog.css` |
| C: popover + JS | `dropdown_menu` (`popover`, `Castanet.menuTree`, `Castanet.position`), `popover` (`Castanet.floating`) | `src/dropdown_menu.rt`, `js/dropdown_menu.js`, `js/popover.js` |

## 1. Your files

For a component `<m>` (snake_case module, e.g. `radio_group`; kebab `<k>`, e.g. `radio-group`):

| File | Exists as | You write |
|---|---|---|
| `src/<m>.rt` | stub (`//! … not yet ported`) | the Rattle parts |
| `css/components/<m>.css` | empty | the `@apply` rules |
| `js/<m>.js` | empty | behaviour, only if needed (leave it empty for path A) |
| `demo/src/pages/<m>.rt` | stub page | the demo page |
| `tests/<m>.test.mjs` | **missing**: create it | browser tests |
| `tests/unit/src/<m>.rt` | empty `run` | Rust markup tests |
| `docs/components/<m>.md` | **missing**: create it | the docs page |

**Do not edit:** `src/lib.rt`, `src/core.rt`, `src/icon.rt`, `src/layout.rt`, `css/index.css`,
`css/theme.css`, `js/00-core.js`, `demo/src/main.rt`, `demo/src/shell.rt`, `demo/src/pages.rt`,
`demo/src/demo.css`, `demo/src/demo.js`, `tests/run.mjs`, `tests/lib/*`, `tests/unit/src/main.rt`, `tests/unit/src/t.rt`,
`docs/COMPONENTS.md`, `docs/DESIGN.md`, `README.md`, the scripts, or another component's files.
You may **use** other components read-only (for example `alert_dialog` uses `button`).

If you need something shared, keep it local and report it:

- **An icon not in `castanet::icon`.** First check the bundled list (`docs/components/icon.md`,
  68 icons). If it is missing, declare the Lucide path data (lucide-static 1.96.0, verbatim) as a
  private `const` in your module and use `Icon::custom("<lucide-name>", PATHS)`, e.g.
  `Icon::custom("chevrons-up-down", CHEVRONS_UP_DOWN)`. That gives the class
  `lucide lucide-<name> cn-icon`. The integrator moves it into `icon.rt` later.
- **A helper (Rust or JS) that other components need.** Write it privately in your file and list
  it under "Proposed shared helpers" in your docs page.
- **A demo-only style.** Prefer an existing `demo-*` helper class (`demo-w-56`, `demo-w-sm`,
  `demo-w-md`, `demo-w-48`, `demo-w-36`, `demo-flex-col`, `demo-full`, `demo-muted`). Otherwise use
  an inline `style` attribute in your demo page.
- **Demo-only behaviour** (a button that changes text on the page, a promise toast). Never put a
  `<script>` in a demo page: the runner fails any page with an inline script or `on*` attribute.
  Ask for it in `demo/src/demo.js` (one delegated listener keyed on your page's ids).

## 2. Rattle parts (`src/<m>.rt`)

**Naming.** One struct per shadcn part, without the component prefix: `RadioGroupItem` →
`radio_group::Item`. The root keeps the component name: `RadioGroup` → `radio_group::RadioGroup`.
Clashes with Rust or prelude names get a suffix (`dropdown_menu::ItemVariant`). Enums for
variants/sizes: `Variant`, `Size`, with an `as_str()` that returns shadcn's exact value, `Default`
on shadcn's default, and `pub const ALL: [Self; N]` for the demo/tests.

**Shape** (copy `src/label.rt` for a one-part component, `src/card.rt` for many plain parts):

```rust
//! Thing: port of shadcn/ui `thing` (new-york-v4). Port path A: …
//! (part mapping, a usage example in ```ignore, behaviour notes)

use crate::core::{element, Attrs};

#[derive(Default, Clone, Debug)]
pub struct Thing {
    attrs: Attrs,        // the field must be called `attrs`: common_builders! uses it
    variant: Variant,
}

impl Thing {
    pub fn new() -> Self { Thing::default() }

    crate::common_builders!();   // .id .class .attr .data .aria (all values escaped)

    pub fn variant(mut self, v: Variant) -> Self { self.variant = v; self }

    /// `children` is trusted HTML.
    pub fn render(&self, children: &str) -> String {
        element("div", "cn-thing",
            &[("data-slot", "thing"), ("data-variant", self.variant.as_str())],
            &self.attrs, children)
    }
}
```

Rules:

- **Markup is shadcn's.** Same element and the same `data-slot` value as the tsx. Emit the same
  `data-*` state attributes (`data-variant`, `data-size`, `data-state`, `data-orientation`,
  `data-inset`, `data-disabled`, …) with the same values, because the copied class strings select on
  them.
- **Class.** The base class is `cn-<data-slot>` (`data-slot="card-header"` → `cn-card-header`).
  Pass it as `element`'s `base_class`: user classes from `.class()` are appended after it. If shadcn's
  class string has `group/<name>` or `peer/<name>` markers, add them to the base class verbatim
  (`"cn-field group/field"`), because Tailwind variants elsewhere refer to them.
- **Defaults vs caller.** Put fixed attributes in `defaults`. An `.attr()` the caller sets with the
  same name **replaces** the default (`Attrs::render`), so callers can override anything.
- **Escaping.** `render(children)` takes trusted HTML. Builders that take text (`.close_label(s)`,
  `.errors(&[..])`, …) escape it themselves with `crate::core::esc`. URLs go through `safe_url`
  (`safe_src` for image sources, which also keeps `data:image/…`). `Attrs::set` applies the same
  check to every URL attribute (`href`, `xlink:href`, `formaction`, `action`, `data`, `poster`,
  `cite`, `ping`, `background`, `codebase`; `src` and `srcset` through `safe_src`), so
  `.attr("formaction", …)` can't bypass it. Attribute names are lower-cased, so `.attr("ID", …)`
  sets the id and `.attr("Data-Slot", …)` replaces the default.
  Never build attributes by hand with `format!`: use `Attrs::set`, `element` and `void_element`.
- **`asChild`.** For a part that wraps another component (trigger, close), offer
  `.apply(Button) -> Button`, which adds your behaviour attributes to the button **and** passes on
  whatever the caller set on your part (`for (k, v) in self.attrs.entries() { b = b.attr(k, v); }`,
  see `dialog::Trigger::apply`), plus a plain `.render(children)` fallback. For links, `.href(url)`
  renders `<a>`. The modal components' `Trigger` / `Close` come from `crate::modal_trigger!` /
  `crate::modal_close!` in `core.rt`; a part that wraps a Radix `Separator` under another
  `data-slot` uses `separator::render_separator`.
- **Void elements** (`input`) use `void_element` and a `render()` without children.
- **No panics.** Rattle aborts on panic: no `unwrap`, `expect`, `[i]` indexing or slicing, and no
  `panic!`. Use `get`, `unwrap_or`, iterators and `match`.
- **ARIA.** Follow the WAI-ARIA APG pattern for the widget: roles (`role="menu"`, `"tablist"`, …),
  `aria-*` states that mirror `data-state` (`aria-expanded`, `aria-checked`, `aria-selected`),
  `aria-orientation`, and `aria-disabled` where `disabled` isn't available. Icons are `aria-hidden`
  (the default). Icon-only buttons need `.aria("label", …)` or an `sr-only` span.
- **Ids.** Never invent ids in Rust (pages may render a component twice). When ARIA needs an id
  reference (`aria-controls`, `aria-labelledby`), let the caller pass one, or set it in JS with
  `Castanet.ensureId(el, "<m>")`.
- **Parts shadcn has but HTML doesn't need** (Portal, Overlay) get no struct. Say so in the module
  doc and the docs page.

**Rattle dialect notes** (Rattle is Rust with a smaller toolchain; these bite in practice):

- Only the crate root (`src/lib.rt`) carries `#![dialect(Rust)]`; module files don't need it.
- No procedural macros (`macro_rules!` works, also exported across crates), no `include_bytes!`,
  no `static mut`. An `include_str!` path must be a literal, and `#[path]` is ignored in `.rt` files.
- `str`, `[T]` and `dyn Trait` aren't types on their own: write impls and signatures for `&str`,
  `&[T]`, `Box<dyn ..>`.
- Method lookup prefers library methods over your trait's method of the same name; call through
  the trait (`Trait::name(&v)`) if you define one.
- Panic-free string handling: `s.chars().take(n).collect::<String>()` instead of `&s[..n]`,
  `v.get(i)` / `v.first()` / iterators instead of `v[i]`, `split_once` instead of index arithmetic.
- `scripts/rattle check` is the compiler for you: run it after every Rust edit (it takes seconds).

## 3. CSS (`css/components/<m>.css`)

```css
/* Thing: class strings verbatim from shadcn/ui new-york-v4 ui/thing.tsx. */

.cn-thing {
  @apply <base class string from the tsx, verbatim>;
}
.cn-thing[data-variant="outline"] {
  @apply <that variant's string, verbatim>;
}
.cn-thing[data-size="sm"] { @apply …; }
```

- **Copy class strings verbatim** from the tsx (`cn(...)` base, each `cva` variant). Don't
  "fix" or reorder them. Variants become attribute selectors on the data attribute the Rust part
  emits.
- The file is imported into `@layer components` already, so app CSS overrides it without
  `!important`.
- Only add **non-shadcn rules** where HTML needs them (native `<dialog>` and `popover` UA styles,
  `display:none` when closed, `::backdrop`). Comment each one with why.
- **Animations.** Keep shadcn's `data-[state=open]:animate-in data-[state=closed]:animate-out …`
  strings. `Castanet.setState` sets `data-state` and waits for the exit animation before you hide
  the element.
- **Popper variables.** Radix's `--radix-<component>-content-transform-origin` /
  `-available-height` etc. are set by `Castanet.position(…, { prefix: "radix-<component>-content" })`,
  so the copied `origin-(--radix-…)` and `max-h-(--radix-…)` classes work.
- The build only scans `css/`, so a utility class you write in Rust or demo markup will **not**
  exist. Express every style as a `.cn-*` rule. (`sr-only`, `border-b` and `border-t` are the only
  utilities guaranteed to exist.)
- **Theme variables.** At runtime the theme exposes shadcn's tokens (`--background`, `--primary`,
  …, `--radius`) and the radius scale `--radius-sm` … `--radius-4xl`. Tailwind's palette
  (`--color-blue-500` …) and the other `@theme` values are inlined by the build and **don't** exist
  as variables: in demo or app CSS write the oklch value, or `calc(var(--radius) * 0.8)`.
- **Specificity.** A plain `[data-variant=…]` selector outweighs a single Tailwind utility, so a
  variant's `border-*` or `bg-*` can beat a state from the base string (`aria-invalid:`,
  `focus-visible:`, `data-[state=on]:`). Where that matters, write the variant/size rules as
  `.cn-x:where([data-variant="…"])` (see `badge.css`, `toggle.css`).
- **Preset utilities.** `shimmer`, `scroll-fade-x` and `scroll-fade-b` (shadcn's preset, not
  Tailwind) are defined in `css/index.css`, so upstream strings that use them compile verbatim.
- Dark mode: shadcn's `dark:` variants work unchanged (`.dark` on `<html>`, or the system preference
  when `<html>` has neither `.dark` nor `.light`).
- Control height: every control is `h-9` by default and `h-8` at `sm`, as in shadcn. If yours is a
  control, check it lines up in a `Toolbar` (section 6).

## 4. JS (`js/<m>.js`), only when the platform can't do it

Path A components have no JS (leave the file empty). For B/C:

```js
/*
 * Thing (port path C). Behaviour modelled on Radix UI's Thing (MIT).
 * Markup: … (which data attributes the script reads)
 * Keyboard: …
 */
(function (C) {
  "use strict";
  C.register("thing", function (root) {
    C.claim(root, '[data-slot="thing"]', "thing").forEach(function (el) {
      // bind listeners on el; per-element state in a WeakMap
    });
  });
})(window.Castanet);
```

The **init contract**:

- `C.register(name, fn(root))` runs `fn(document)` on DOMContentLoaded (or at once if already
  loaded), and again on every `Castanet.init(root)`.
- `fn` must be **idempotent**. Use `C.claim(root, selector, name)`: it returns only elements in
  `root` (including `root` itself) not yet claimed for `name`.
- Prefer **delegated listeners on `document`** for clicks and keys, set up once at file load. Use
  per-element listeners only where events don't bubble.
- The build wraps the whole bundle in one guard, so loading `castanet.js` twice runs it once:
  document listeners installed at file load are never doubled.
- **No globals** besides what's on `Castanet`. No inline handlers, no `eval`, no dependencies, ES5-ish
  syntax (no build step; files are concatenated as-is). The build runs `node --check` on each file.
- State lives in the DOM: `data-state="open|closed"` (`C.setState(el, state, [alsoTheseEls])`
  updates `el` and e.g. the trigger, then resolves after exit animations), plus the matching
  `aria-*`.
- Emit events with `C.emit(el, "castanet:<event>", detail, cancelable)`. Reuse a name below before
  inventing one, and add a new one to this list:

  | Event | Emitted by |
  |---|---|
  | `castanet:open`, `castanet:close` | every overlay (dialog family, menus, popover, hover card, tooltip, select, combobox, command dialog), collapsible, the sidebar's mobile sheet |
  | `castanet:select` (cancelable) | dropdown / context / menubar items, command items, navigation menu links |
  | `castanet:checked-change` | checkbox, switch, checkbox / radio menu items |
  | `castanet:pressed-change` | toggle |
  | `castanet:value-change` | radio group, toggle group, select, combobox, command, slider, input OTP, tabs, accordion, navigation menu, calendar, carousel, resizable (`{ layout }`), progress, chart |
  | `castanet:value-commit` | slider (end of a drag or key press) |
  | `castanet:complete` | input OTP (all slots filled) |
  | `castanet:search` | command (input changed) |
  | `castanet:month-change` | calendar |
  | `castanet:scroll-state` | message scroller |
  | `castanet:toast-action`, `castanet:toast-cancel`, `castanet:toast-dismiss` | sonner |
  | `castanet:theme-change` | the theme helper |

Shared helpers in `js/00-core.js` (read the doc comment above each):

| Helper | Use |
|---|---|
| `C.setState(el, "open"\|"closed", also)` | sets `data-state` (on `el` and `also`), returns a Promise that resolves `true` when the exit animation is done and the state wasn't changed again meanwhile |
| `C.position(content, anchor, { side, align, sideOffset, alignOffset, padding, prefix })` | fixed positioning with flip + clamp; sets `data-side`/`data-align` and the popper CSS vars |
| `C.roving(event, items, current, { orientation, loop })` | ↑↓/←→ Home End; returns the item to focus (or null) |
| `C.typeahead()` | returns `fn(event, items, current)` for type-to-select |
| `C.focusable(el)`, `C.focus(el)`, `C.trapFocus(el)` → release fn, `C.returnFocus(fallback)` | focus management |
| `C.modal.open(dialog, opener)`, `C.modal.close(dialog)` | modal `<dialog>`s: Esc, backdrop, focus trap/return, animations; only the opener gets `aria-expanded="true"`. Any `<dialog data-castanet-modal>` is bound automatically |
| `C.floating.show(el)`, `C.floating.hide(el, also)`, `C.floating.follow(isActive, place, ignore)` | `popover="manual"` content: show, animate out then hide, re-place on scroll/resize |
| `C.isClippedOut(el)` | true when `el` lies wholly outside the viewport or outside an ancestor that clips or scrolls (menus close when their trigger is scrolled away) |
| `C.menuTree(cfg)` | the menu engine (menus, submenus, roving focus, typeahead, select, dismissal) behind dropdown, context and menubar menus |
| `C.syncChecked(selector, onChange)` → `syncAll(root)` | mirror native `checked` into `data-state` on change, reset and init |
| `C.safeUrl(url)` | the JS twin of `safe_url` (`javascript:`, `vbscript:`, `data:` → `#`) |
| `C.popover.open(el)`, `C.popover.close(el, focusTrigger)` | open/close the popover that contains `el` |
| `C.confirm({ title, description, action, cancel, variant })` → Promise<boolean> | an alert dialog. Markup shortcut: `data-confirm="Question?"` on a button, link or form |
| `C.nameFrom(el, source)` | gives `el` (a listbox, a panel) the accessible name of `source` (its trigger or input) when it has none |
| `C.uid(prefix)`, `C.ensureId(el, prefix)`, `C.emit`, `C.isDisabled(el)` | small utils; for ids the script references (`aria-activedescendant`, `aria-controls`) always go through `C.ensureId` at the time of use, since items can be swapped in after init |
| `C.theme` | theme get/set/toggle |

**Popovers** (path C floating content): render the content with `popover="manual"` and open it with
`C.floating.show`, close it with `C.floating.hide` (it waits for the exit animation), position it
with `C.position` after showing it, and keep it placed with `C.floating.follow` (see
`js/popover.js`). A menu uses `C.menuTree` instead.

## 5. Demo page (`demo/src/pages/<m>.rt`)

```rust
//! Demo page for `castanet::thing`.

use crate::shell::{example, section, Page};
use castanet::thing::{Thing, Variant};
use castanet::text;

pub fn page() -> Page {
    let mut body = String::new();
    let variants: String = Variant::ALL.iter()
        .map(|v| Thing::new().variant(*v).render(&text(v.as_str()))).collect();
    body.push_str(&section("Variants", &example("every variant", &variants)));
    // … every variant, size and state (disabled, invalid, open, checked, with icon, rtl if relevant)
    Page::new("Thing", "shadcn's one-line description.", body)
}
```

- `section(title, body)` gives a titled section and `example(caption, html)` a bordered preview
  box with `data-demo="<slug of caption>"`. Tests select on that attribute.
- Show **every** variant, size and state, and the shadcn docs examples. Give elements that tests
  need stable ids, prefixed or descriptive (`#trigger-account`).
- The page is listed already (`demo/src/pages.rt`, `main.rt`). Returning `Page::new` instead of
  `Page::stub` marks it ported on the index.

## 6. Tests

**Browser (`tests/<m>.test.mjs`).** `node tests/run.mjs <m>` (or `scripts/test <m>`) loads
`demo/out/<m>.html` in headless Chrome, in light and dark, and for every page automatically:

- fails on any console error or uncaught exception;
- runs the **alignment checker** (`tests/lib/alignment.mjs`) on every `Toolbar`/`Inline` row and
  every flex row of form controls in your demo. Controls in a row must share height and vertical
  centre (±1px), and labels must sit a uniform distance above their controls. A row that mixes sizes
  on purpose (a size showcase) opts out with `.attr("data-castanet-align", "off")`;
- then runs your default export, where each test gets a fresh page:

```js
// Thing: what these tests cover.
import { attr, focused, rect } from "./lib/dom.mjs";

export default {
  "Enter opens and focuses the first item": async ({ page, assert, theme }) => {
    await page.eval(() => document.getElementById("trigger-x").focus());
    await page.press("Enter");
    await page.until(() => document.getElementById("menu-x").dataset.state === "open");
    await page.settle();                      // wait for animations
    assert.equal(await focused(page), "#item-1");
  },
};
```

`page` helpers: `eval(fn, ...args)`, `until(fn, {timeout, message}, ...args)`, `click(selector|{x,y})`,
`hover`, `press("Shift+Tab")`, `type("text")`, `settle()`, `setTheme`, `screenshot`, `send(cdpMethod,
params)`. `assert` is `node:assert/strict` plus `assert.near(a, b, tolerance, message)`.

Cover: markup/ARIA of each part, every variant's computed style differs as expected, and for
interactive components **keyboard behaviour** (per the APG), pointer behaviour, focus return,
open/close animation states and positioning.

**Rust (`tests/unit/src/<m>.rt`).** Exact-markup checks, run by `scripts/rattle check`:

```rust
use crate::t::T;
use castanet::thing::Thing;

pub fn run(t: &mut T) {
    t.eq("default", &Thing::new().render("x"), "<div class=\"cn-thing\" data-slot=\"thing\">x</div>");
    t.contains("escapes", &Thing::new().attr("title", "<&>").render(""), "title=\"&lt;&amp;&gt;\"");
}
```

**Keys.** `page.press` knows Enter, Escape, Tab, Space, the arrows, Home, End, PageUp, PageDown,
Backspace, letters and digits, with `Shift+` / `Control+` / `Alt+` / `Meta+` prefixes.

**The demo copies the bundles.** `build-demo` writes `castanet.css` / `castanet.js` into the demo
folder from the crate's `src/assets`, so after `build-css` / `build-js` rebuild the demo:
`SKIP_DEMO=1` tests the old assets.

**Working in parallel.** The CSS/JS bundles and `demo/out` are shared outputs. Build the demo into
your own folder so test runs don't collide:

```sh
scripts/build-css && scripts/build-js            # rebuilds src/assets from everyone's current files
DEMO_OUT=demo/out-<m> scripts/test <m>           # build the demo there and test your page
```

If `build-css` or `build-js` fails on **another** component's file, that file is mid-edit: retry
shortly, and don't edit it. Keep your own files compiling at all times (an empty rule set is fine).

## 7. Docs page (`docs/components/<m>.md`)

Copy the outline of `docs/components/button.md`: what it is (one line, shadcn's), port path, a usage
example, a parts table (shadcn name → Castanet struct, element, `data-slot`, builders), variants and
sizes, behaviour and keyboard (for B/C), JS events, accessibility notes, differences from shadcn and
why, and "Proposed shared helpers" if you have any.

## 8. Checklist

- [ ] `src/<m>.rt`: every part, `data-slot`, `cn-*` class, data attributes and ARIA as in shadcn/APG;
      enums with `ALL`; no `unwrap`/indexing/slicing/`panic!`; text and URLs escaped by builders;
      module doc with mapping, example and behaviour.
- [ ] `css/components/<m>.css`: verbatim class strings; non-shadcn rules commented.
- [ ] `js/<m>.js` (B/C only): `C.register` + `C.claim`; idempotent; `data-state` + `aria-*`;
      keyboard per APG; events emitted; no console errors.
- [ ] `demo/src/pages/<m>.rt`: `Page::new`, every variant/size/state; stable ids for tests.
- [ ] `tests/<m>.test.mjs` passes in light and dark, alignment checker included.
- [ ] `tests/unit/src/<m>.rt` passes (`scripts/rattle check`).
- [ ] `docs/components/<m>.md` written.
- [ ] Rebuilt assets: `scripts/build-css && scripts/build-js && scripts/rattle check`.
- [ ] Only your component's files changed; new icons/helpers reported, not added to shared files.
- [ ] Screenshot your page in light and dark (`node tests/run.mjs <m> --shots DIR`) and compare it
      with shadcn's docs.
