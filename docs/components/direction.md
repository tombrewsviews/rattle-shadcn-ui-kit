# Direction (documentation only)

shadcn's `direction` (`DirectionProvider`, `useDirection`) passes a reading direction to Radix
components through React context. Castanet has no module for it: server-rendered HTML already has
the platform's own mechanism, the `dir` attribute.

```rust
// The whole page right-to-left (and its language):
let html = format!("<html lang=\"ar\" dir=\"rtl\">…</html>");
// Or one region:
let html = format!("<div dir=\"rtl\">{}</div>", castanet::tabs::Tabs::new().render(&tabs));
```

- The copied class strings use logical properties and Tailwind's `rtl:` variant, so layout mirrors
  with `dir="rtl"` on any ancestor.
- The scripts read the computed `direction` of the component (`getComputedStyle(el).direction`), so
  keyboard behaviour mirrors in tabs, slider, the menubar bar, the navigation menu and the scroll
  area (← and → swap), and the toaster takes `.dir()`.
- Known gaps: context-menu and menubar submenus, the toggle group and the carousel don't mirror
  their arrow keys yet, and the calendar is English-only.
