# Attachment

A file attached to a message or a composer, with upload states. Port of shadcn/ui `attachment`
(new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::attachment::{Action, Actions, Attachment, Content, Description, Group, Media,
    MediaVariant, State, Title, Trigger};
use castanet::{icon, spinner::Spinner, text, Orientation};

Attachment::new().state(State::Uploading).render(&format!("{}{}{}",
    Media::new().render(&Spinner::new().render()),
    Content::new().render(&format!("{}{}",
        Title::new().render(&text("report.pdf")),
        Description::new().render(&text("Uploading… 42%")))),
    Actions::new().render(&Action::new().aria("label", "Remove report.pdf").render(&icon::x().render()))));

// An image tile that opens a preview
Attachment::new().orientation(Orientation::Vertical).render(&format!("{}{}",
    Media::new().variant(MediaVariant::Image).render("<img src=\"/t/1.png\" alt=\"sunset.png\">"),
    Trigger::new().href("/files/1").render("<span class=\"sr-only\">Open sunset.png</span>")));

Group::new().render(&chips);   // a scrolling, snapping row
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Attachment` | `attachment::Attachment` | `<div>` (`group/attachment`) | `attachment` (+ `data-state`, `data-size`, `data-orientation`) |
| `AttachmentGroup` | `attachment::Group` | `<div>` | `attachment-group` |
| `AttachmentMedia` | `attachment::Media` | `<div>` | `attachment-media` (+ `data-variant`) |
| `AttachmentContent` | `attachment::Content` | `<div>` | `attachment-content` |
| `AttachmentTitle` | `attachment::Title` | `<span>` | `attachment-title` |
| `AttachmentDescription` | `attachment::Description` | `<span>` | `attachment-description` |
| `AttachmentActions` | `attachment::Actions` | `<div>` | `attachment-actions` |
| `AttachmentAction` | `attachment::Action` | a `button::Button` (ghost, `icon-xs`) | `attachment-action` |
| `AttachmentTrigger` | `attachment::Trigger` | `<button type="button">`, or `<a>` with `.href()` | `attachment-trigger` |

| Builder | Values | Default |
|---|---|---|
| `Attachment::state(State)` | `Idle` (dashed border), `Uploading`, `Processing` (shimmering title, dimmed image), `Error` (destructive tint), `Done` | `Done` |
| `Attachment::size(Size)` | `Default` (40px media), `Sm` (32px), `Xs` (28px, `rounded-lg`) | `Default` |
| `Attachment::orientation(Orientation)` | `Horizontal` (chip, `min-w-40`), `Vertical` (tile, `w-24` / `w-30` with content, actions top-right) | `Horizontal` |
| `Media::variant(MediaVariant)` | `Icon`, `Image` (`<img>` cover, 60% opacity until done/idle) | `Icon` |
| `Action::variant / size / disabled` | any `button::Variant` / `Size` | `Ghost` / `IconXs` |

`Action::button()` returns the configured `Button` for further builders (`.href()`).
`State::ALL`, `Size::ALL`, `MediaVariant::ALL` list the values.

## Behaviour (CSS only)

- `Trigger` covers the whole chip (`absolute inset-0 z-10`); `Actions` sit above it (`z-20`), so
  both stay clickable. A chip with a trigger gets a hover tint; the chip shows a ring while
  anything inside has focus.
- `Group` scrolls horizontally with scroll snapping, no scrollbar, and fades the edge it can still
  scroll towards.

## Accessibility

- Give `Trigger` a name (`.aria("label", "Open report.pdf")` or an `sr-only` child) and every
  icon-only `Action` an `aria-label`.
- Announce upload progress yourself if it matters (e.g. a `role="status"` description); the state
  attribute is only visual.

## Differences from shadcn

- `asChild` on `AttachmentTrigger` becomes `.href(url)`.
- shadcn's `shimmer` and `scroll-fade-x` utilities come from its own Tailwind preset, not Tailwind:
  Castanet defines them as plain-CSS utilities in `css/index.css` (a moving gradient clipped to the
  title text; a scroll-driven mask), so `attachment.css` keeps the upstream strings verbatim.
  Without scroll-timeline support the group shows no fade.
