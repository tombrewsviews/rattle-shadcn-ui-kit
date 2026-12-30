# Card

Displays a card with header, content, and footer. Port of shadcn/ui `card` (new-york-v4).
**Port path A.**

```rust
use castanet::button::{Button, Variant};
use castanet::card::{Action, Card, Content, Description, Footer, Header, Title};
use castanet::text;

Card::new().render(&[
    Header::new().render(&[
        Title::new().render(&text("Login to your account")),
        Description::new().render(&text("Enter your email below to login to your account")),
        Action::new().render(&Button::new().variant(Variant::Link).render(&text("Sign Up"))),
    ].concat()),
    Content::new().render(&form_html),
    Footer::new().render(&Button::new().render(&text("Login"))),
].concat());
```

## Parts

All parts are `<div>`s with only the common builders and `render(children)`.

| shadcn | Castanet | `data-slot` / class |
|---|---|---|
| `Card` | `card::Card` | `card` / `cn-card` |
| `CardHeader` | `card::Header` | `card-header` |
| `CardTitle` | `card::Title` | `card-title` |
| `CardDescription` | `card::Description` | `card-description` |
| `CardAction` | `card::Action` | `card-action` (top right of the header, via the header's grid) |
| `CardContent` | `card::Content` | `card-content` |
| `CardFooter` | `card::Footer` | `card-footer` |

shadcn's `[.border-b]:pb-6` (header) and `[.border-t]:pt-6` (footer) work: `.class("border-b")`
and `.class("border-t")` are compiled in.

## Accessibility

`Title` is a `<div>`, as in shadcn. If the card is a page region, put a heading inside it or set
`.attr("role", "region").aria("labelledby", …)`.

## Differences from shadcn

None in markup. Utility classes other than `border-b`/`border-t` (e.g. shadcn's `w-full` on the
footer button) are not part of the compiled CSS; they work only if your app has its own utility CSS.
