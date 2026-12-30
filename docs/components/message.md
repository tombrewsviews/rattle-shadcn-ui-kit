# Message

A chat message: an avatar beside a column of content (bubbles, attachments), with an optional
header and footer, aligned to either side. Port of shadcn/ui `message` (new-york-v4).
**Port path A** (HTML + CSS).

```rust
use castanet::bubble::{self, Bubble};
use castanet::message::{Align, Avatar, Content, Footer, Header, Message};
use castanet::text;

let body = [
    Header::new().render(&text("Jordan · 09:41")),
    Bubble::new().variant(bubble::Variant::Secondary)
        .render(&bubble::Content::new().render(&text("Can you review the PR?"))),
    Footer::new().render(&text("Seen")),
].concat();
Message::new().render(&format!("{}{}", Avatar::new().render(&avatar_html), Content::new().render(&body)));
Message::new().align(Align::End).render(&Content::new().render(&my_bubble));
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `MessageGroup` | `message::Group` | `<div>` | `message-group` |
| `Message` | `message::Message` | `<div>` (`group/message`) | `message` (+ `data-align`) |
| `MessageAvatar` | `message::Avatar` | `<div>` | `message-avatar` |
| `MessageContent` | `message::Content` | `<div>` | `message-content` |
| `MessageHeader` | `message::Header` | `<div>` | `message-header` |
| `MessageFooter` | `message::Footer` | `<div>` | `message-footer` |

`Message::align(Align)`: `Start` (default, the other person) or `End` (you: row reversed, content
flush right, footer right-aligned). All parts have the common builders; `render(children)` takes
trusted HTML.

## Behaviour (CSS only)

- The avatar sits at the bottom of the row; when the message has a `Footer` it lifts by 2rem so
  it lines up with the last bubble, not the footer.
- Header and footer are `text-xs` muted with `px-3`, aligned with the bubble text; inside a message
  with a ghost bubble (`data-variant=ghost`) they drop the padding.
- Content stacks its children `gap-2.5` apart; at `align=end` each child aligns to the end.

## Accessibility

- Put a name in the header (or an `sr-only` one) so screen-reader users know who is speaking; an
  avatar image needs `alt` text or `alt=""` when the name is shown.
- Inside a transcript, wrap messages in `message_scroller::Item`s: its content has `role="log"`.

## Differences from shadcn

- None in markup or classes. `MessageAvatar` is only the round slot: put Castanet's `avatar`, an
  `<img>`, or initials inside (shadcn's demos use `Avatar`).
