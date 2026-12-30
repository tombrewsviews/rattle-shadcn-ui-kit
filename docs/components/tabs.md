# Tabs

A set of layered sections of content, known as tab panels, that are displayed one at a time. Port of
shadcn/ui `tabs` (new-york-v4). **Port path C:** server-rendered tabs (the active one marked in
the HTML, so nothing flashes) plus `js/tabs.js` for the WAI-ARIA tabs pattern.

```rust
use castanet::tabs::{Content, List, ListVariant, Tabs, Trigger};
use castanet::{text, Orientation};

Tabs::new().render(&[
    List::new().render(&[
        Trigger::new().value("account").active(true).render(&text("Account")),
        Trigger::new().value("password").render(&text("Password")),
        Trigger::new().value("billing").disabled(true).render(&text("Billing")),
    ].concat()),
    Content::new().value("account").active(true).render("…"),
    Content::new().value("password").render("…"),
    Content::new().value("billing").render("…"),
].concat());

// Line variant, vertical, manual activation, default value on the root:
Tabs::new().orientation(Orientation::Vertical).manual(true).default_value("b").render(&[
    List::new().variant(ListVariant::Line).orientation(Orientation::Vertical).render("…"),
    // …
].concat());
```

## Parts

> **Mark the active tab on the server.** `.default_value(v)` only tells the script which tab to
> activate; it can't mark the parts (they are rendered first). Put `.active(true)` on the matching
> `Trigger` and `Content` too, or every panel stays `hidden` until the script runs.

| shadcn | Castanet | Element / role | `data-slot` | Builders |
|---|---|---|---|---|
| `Tabs` | `Tabs` | `<div data-orientation>`; `<nav>` with `.nav(true)` | `tabs` | `.orientation(Orientation)` (default horizontal), `.default_value(v)` (Radix `defaultValue`), `.manual(bool)` (Radix `activationMode="manual"`), `.nav(bool)` (link tabs) |
| `TabsList` (+ `tabsListVariants`) | `List` | `<div role="tablist" aria-orientation>`; no role with `.links(true)` | `tabs-list` | `.variant(ListVariant::Default \| Line)`, `.orientation(Orientation)` (aria before the script runs), `.links(bool)` (link tabs) |
| `TabsTrigger` | `Trigger` | `<button role="tab" aria-selected>`; `<a href aria-current>` with `.href(url)` | `tabs-trigger` | `.value(v)`, `.active(bool)`, `.disabled(bool)`, `.href(url)` (link tabs) |
| `TabsContent` | `Content` | `<div role="tabpanel" tabindex="0">`, `hidden` unless active | `tabs-content` | `.value(v)`, `.active(bool)` |

`ListVariant::ALL` lists the variants. `data-state="active|inactive"` on triggers and panels, as Radix.

## Keyboard and pointer (WAI-ARIA tabs pattern)

| Key / action | Result |
|---|---|
| click | activate the tab |
| ← → (↑ ↓ when vertical) | move focus to the previous / next tab, wrapping; disabled tabs skipped; activates it (automatic mode) |
| Home / End | first / last tab |
| Enter / Space | activate the focused tab (manual mode) |
| Tab | from the active tab into its panel (one tab stop for the whole list) |

In RTL (`dir="rtl"`), ← and → are swapped. The script wires `aria-controls` / `aria-labelledby` with
generated ids, copies the root's orientation to the tablist, and activates `.default_value()` (else
the first enabled tab) when no part was rendered `.active(true)`.

## Link tabs

When each tab is its own URL (shadcn: `TabsTrigger asChild` around a router `Link`), render the bar
as navigation with the same look: `Tabs::nav(true)` (a `<nav>`; give it `.aria("label", …)`),
`List::links(true)` (no `tablist` role) and `Trigger::href(url)` on each tab. The active link gets
`data-state="active"` and `aria-current="page"`; a disabled one drops its `href` and gets
`aria-disabled="true"` (dimmed, not clickable). There are no panels: each link loads its page. Links
are ordinary Tab stops (no arrow-key roving) and the script leaves them alone.

```rust
use castanet::tabs::{List, Tabs, Trigger};
use castanet::text;
Tabs::new().nav(true).aria("label", "Views").render(&List::new().links(true).render(&[
    Trigger::new().href("/settings/general").active(true).render(&text("General")),
    Trigger::new().href("/settings/billing").render(&text("Billing")),
].concat()));
```

Radix keeps `role="tab"` on such links, which tells assistive technology they switch panels in
place; Castanet uses plain navigation semantics instead.

## Events

`castanet:value-change` on the `Tabs` root, `detail.value` = the new tab's value (only when it changes).

## Differences from shadcn

- No `value`/`onValueChange` props: render the active tab with `.active(true)` (server state, e.g.
  from `?tab=`), or set `.default_value()`; listen for `castanet:value-change` on the client.
- Inactive panels stay in the DOM with `hidden` (Radix unmounts them, unless `forceMount`).
