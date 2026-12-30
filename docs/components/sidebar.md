# Sidebar

A composable, themeable and customizable sidebar component. Port of shadcn/ui `sidebar`
(new-york-v4). **Port path C**: the server renders the state (from the `sidebar_state` cookie),
CSS lays it out, `js/sidebar.js` toggles it, writes the cookie, shows collapsed-mode tooltips and
the mobile sheet.

```rust
use castanet::sidebar as sb;

let open = sb::read_state(cookie_header).unwrap_or(true);
let p = sb::Provider::new().open(open);
p.render(&[
    p.sidebar().collapsible(sb::Collapsible::Icon).render(&[
        sb::Header::new().render(&team_switcher),
        sb::Content::new().render(&sb::Group::new().render(&[
            sb::GroupLabel::new().render(&text("Application")),
            sb::GroupContent::new().render(&sb::Menu::new().render(&sb::MenuItem::new().render(
                &sb::MenuButton::new().href("/inbox").active(true).tooltip("Inbox")
                    .render(&format!("{}<span>Inbox</span>", inbox_icon)),
            ))),
        ].concat())),
        sb::Footer::new().render(&user_menu),
        sb::Rail::new().render(),
    ].concat()),
    sb::Inset::new().render(&format!("<header>{}</header>{}", sb::Trigger::new().render(), page)),
].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `SidebarProvider` | `sidebar::Provider` | `<div>` flex row | `sidebar-wrapper` |
| `Sidebar` | `sidebar::Sidebar` | `div.group.peer` > gap + fixed container > inner | `sidebar`, `sidebar-gap`, `sidebar-container`, `sidebar-inner` |
| `SidebarTrigger` | `Trigger` | ghost icon `Button` (size-7) | `sidebar-trigger` |
| `SidebarRail` | `Rail` | `<button tabindex="-1">` | `sidebar-rail` |
| `SidebarInset` | `Inset` | `<main>` | `sidebar-inset` |
| `SidebarInput` | `Input` (`.apply(input::Input)`) | `<input>` h-8 | `sidebar-input` |
| `SidebarHeader` / `Footer` / `Content` | `Header` / `Footer` / `Content` | `<div>` | `sidebar-header` … |
| `SidebarSeparator` | `Separator` | `<div role="none">` | `sidebar-separator` |
| `SidebarGroup` / `GroupLabel` / `GroupAction` / `GroupContent` | same names | `<div>` / `<div>` or `<button>` / `<button>` / `<div>` | `sidebar-group…` |
| `SidebarMenu` / `MenuItem` | `Menu` / `MenuItem` | `<ul>` / `<li>` | `sidebar-menu`, `sidebar-menu-item` |
| `SidebarMenuButton` | `MenuButton` | `<button>`, `<a>` with `.href()` | `sidebar-menu-button` |
| `SidebarMenuAction` / `MenuBadge` / `MenuSkeleton` | same names | `<button>` / `<div>` / `<div>` | `sidebar-menu-action` … |
| `SidebarMenuSub` / `SubItem` / `SubButton` | same names | `<ul>` / `<li>` / `<a>` | `sidebar-menu-sub…` |
| `useSidebar` | `Castanet.sidebar(el)` (JS) | | |

Builders:
- `Provider`: `.open(bool)` (default true), `.keyboard_shortcut(bool)` (Ctrl/⌘+B, default true),
  `.cookie_name(Option<&str>)` (default `sidebar_state`; `None` writes none), `.sidebar()` (a
  `Sidebar` preset with the open state). Width variables `--sidebar-width` (16rem) and
  `--sidebar-width-icon` (3rem) default in CSS; override with `.attr("style", "--sidebar-width: 20rem")`.
- `Sidebar`: `.side(Side::Left|Right)`, `.variant(Variant::Sidebar|Floating|Inset)`,
  `.collapsible(Collapsible::Offcanvas|Icon|None)`, `.open(bool)`, `.mobile_label(text)`. Builders
  (`.id .class .attr`) apply to the container, as shadcn spreads props there.
- `MenuButton`: `.variant(MenuButtonVariant)`, `.size(MenuButtonSize::Default|Sm|Lg)`, `.active()`
  (+ `aria-current="page"` on links), `.disabled()`, `.href()`, `.tooltip(text)`.
- `MenuAction`: `.show_on_hover(bool)`. `MenuSkeleton`: `.show_icon(bool)`, `.width(percent)`.
  `MenuSubButton`: `.size(SubButtonSize::Sm|Md)`, `.active()`, `.disabled()`, `.href()`, `.button(bool)`.
  `GroupLabel::render_button()` renders a `<button>` (`asChild` with a collapsible trigger).
- `read_state(cookie_header)` / `read_state_named(header, name)` → `Option<bool>`; constants
  `COOKIE_NAME`, `COOKIE_MAX_AGE`, `WIDTH`, `WIDTH_MOBILE`, `WIDTH_ICON`.

For a right-hand sidebar, render it after the `Inset` (as shadcn's examples do). For a collapsible
menu entry, add `collapsible::Trigger::new().target(id).attributes()` to a `MenuButton` and wrap
the `MenuSub` in a `collapsible::Content` with that id.

## Behaviour and keyboard

- Desktop (≥ 768px): a trigger, the rail or Ctrl/⌘+B toggle `data-state` expanded ↔ collapsed and
  `data-collapsible` (`""` ↔ the mode) on the sidebar, mirror it on the wrapper, and write
  `sidebar_state=true|false; path=/; max-age=604800`. Width, position and label transitions are
  shadcn's CSS.
- Collapsed to icons: menu buttons with `.tooltip()` show it on the right on hover / keyboard focus.
- Mobile (< 768px): the trigger opens the sidebar as a left/right sheet (18rem, backdrop, slide
  animation from shadcn's Sheet): the container becomes `role="dialog" aria-modal="true"`, focus
  moves in and is trapped; Esc, a click on the backdrop or the trigger close it and focus returns.
  The sheet always shows the full sidebar; the desktop state is kept.
- Triggers get `aria-expanded` and `aria-controls`.
- Events on the wrapper: `castanet:open` / `castanet:close` (`detail.mobile`). API (`useSidebar`):
  `Castanet.sidebar(el)` → `state() open() setOpen(b) openMobile() setOpenMobile(b) isMobile() toggleSidebar()`.

## Differences from shadcn

- Mobile: the same markup turns into a sheet with CSS (`data-mobile-state`) instead of rendering a
  Radix `Sheet`; there is no `inert` on the rest of the page (focus is trapped instead).
- Tooltips are a small built-in popover styled with `ui/tooltip.tsx`'s classes (no dependency on
  the `tooltip` module).
- `SidebarMenuSkeleton` takes a fixed `.width()` (default 70%) instead of a random one.
- `--sidebar-width` defaults are CSS, not an inline style. Menu buttons emit `data-variant`
  (shadcn picks the class in JS). Variant/size rules use `:where()` so `data-[active=true]:` and
  `hover:` from the base string win, as in Tailwind's order.
- `SidebarSeparator`/skeletons are rendered directly with the separator/skeleton classes merged
  (tailwind-merge rules applied by hand).

## Shared helpers

- Proposed: the collapsed-menu tooltip is built into `js/sidebar.js` (from each button's
  `data-tooltip`, no per-button markup); the tooltip module could replace it, at the cost of
  rendering a tooltip per menu button.
- `house`, `inbox`, `settings`, `folder`, `panels-top-left` and `chevrons-up-down` are bundled in
  `castanet::icon`.

