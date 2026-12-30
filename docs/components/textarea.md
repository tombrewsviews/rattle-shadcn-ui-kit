# Textarea

Displays a form textarea or a component that looks like a textarea. Port of shadcn/ui `textarea`
(new-york-v4). **Port path A** (HTML + CSS).

```rust
use castanet::textarea::Textarea;

Textarea::new().id("message").name("message").placeholder("Type your message here.").render();
Textarea::new().value(&saved).invalid(has_error).aria("describedby", "message-error").render();
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Textarea` | `textarea::Textarea` | `<textarea>` | `textarea` |

Builders: `.name()`, `.value(text)` (the initial content, escaped), `.placeholder()`, `.rows(n)`,
`.disabled(bool)`, `.required(bool)`, `.readonly(bool)`, `.invalid(bool)` (`aria-invalid="true"`),
plus the common `.id .class .attr .data .aria`. `render()` takes no children: the text goes in with
`.value()`.

## Behaviour

`field-sizing: content` (upstream's `field-sizing-content`) makes it grow with its text from
`min-h-16`, in browsers that support it; elsewhere it is a fixed-height, resizable textarea.

## Accessibility

Name it with a `<label for>` (`field::Label::new().for_id(..)`), link help and errors with
`.aria("describedby", ..)`, mark errors with `.invalid(true)`.

## Differences from shadcn

- `render()` without children; the content is `.value()`, escaped. A value starting with a newline
  keeps it (the HTML parser drops one leading newline, so one is added).
