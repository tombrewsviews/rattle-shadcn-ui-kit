# Avatar

An image element with a fallback for representing the user. Port of shadcn/ui `avatar`
(new-york-v4), behaviour of Radix Avatar. **Port path A** (HTML + CSS), plus a tiny script.

```rust
use castanet::avatar::{Avatar, Badge, Fallback, Group, GroupCount, Image, Size};
use castanet::text;

Avatar::new().size(Size::Lg).render(&format!("{}{}",
    Image::new().src("/u/42.png").alt("Ada Lovelace").render(),
    Fallback::new().render(&text("AL"))));

Group::new().render(&[avatar_a, avatar_b, GroupCount::new().render(&text("+3"))].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Avatar` | `avatar::Avatar` | `<span>` | `avatar` |
| `AvatarImage` | `avatar::Image` | `<img>` | `avatar-image` |
| `AvatarFallback` | `avatar::Fallback` | `<span>` | `avatar-fallback` |
| `AvatarBadge` | `avatar::Badge` | `<span>` | `avatar-badge` |
| `AvatarGroup` | `avatar::Group` | `<div>` | `avatar-group` |
| `AvatarGroupCount` | `avatar::GroupCount` | `<div>` | `avatar-group-count` |

Builders: `Avatar::size(Size)`; `Image::src(url)` (through `safe_src`: unsafe schemes become `#`, `data:image/…` URLs are kept), `Image::alt(text)`; the
common `.id .class .attr .data .aria` on all. `Image::render()` takes no children.

| `Size` | `data-size` | Box | Fallback text | Badge |
|---|---|---|---|---|
| `Sm` | `sm` | 24px | 12px | 8px, icon hidden |
| `Default` | `default` | 32px | 14px | 10px, icon 8px |
| `Lg` | `lg` | 40px | 14px | 12px, icon 8px |

`GroupCount` follows the size of the avatars in its group.

## Behaviour and JS

Radix mounts the image only once it has loaded. Castanet renders the `<img>` stacked over the
fallback: while it loads the fallback shows through, once loaded it covers it. `js/avatar.js` sets
`hidden` on an image that fails (an `error` listener in the capture phase, plus a check on init for
images that failed earlier) and clears it when a new `src` loads. An image without `src` is hidden by
CSS.

## Accessibility

Give `Image` an `alt` (the person's name) when the avatar stands alone; use `alt("")` when a name is
next to it.

## Differences from shadcn

- Both image and fallback are in the HTML (no client-side mounting); Radix's `delayMs` has no
  equivalent.
- Without JS a broken image shows the browser's broken-image glyph over the fallback.
