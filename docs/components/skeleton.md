# Skeleton

Use to show a placeholder while content is loading. Port of shadcn/ui `skeleton` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::skeleton::Skeleton;

Skeleton::new().attr("style", "height:1rem;width:250px").render("");
Skeleton::new().class("avatar-placeholder").render("");   // sized by your app's CSS
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Skeleton` | `skeleton::Skeleton` | `<div>` | `skeleton` |

Common builders `.id .class .attr .data .aria`. It pulses (`animate-pulse`), `bg-accent`, `rounded-md`,
and has no size of its own, as upstream.

## Accessibility

A skeleton is visual only. Mark the loading region with `aria-busy="true"` on its container (and an
`sr-only` "Loading…" text if the wait is long).

## Differences from shadcn

- shadcn sizes skeletons with utility classes (`h-4 w-[250px] rounded-full`). Castanet ships no
  utilities, so give the size with your app's CSS or an inline `style`.
