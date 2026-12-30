# Input

Displays a form input field. Port of shadcn/ui `input` (new-york-v4). **Port path A.**

```rust
use castanet::input::Input;

Input::new().kind("email").id("email").name("email").placeholder("m@example.com").required(true).render();
Input::new().kind("file").render();
Input::new().value(&saved).invalid(has_error).render();     // aria-invalid="true" -> red ring
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Input` | `input::Input` | `<input>` (void: `render()` takes no children) | `input` |

Builders: `.kind(type)` (default `text`), `.name()`, `.value()`, `.placeholder()`, `.disabled(bool)`,
`.required(bool)`, `.readonly(bool)`, `.invalid(bool)` (`aria-invalid="true"`), plus the common
builders (`.attr("autocomplete", "email")` etc.). All values are escaped.

## Accessibility

Name it with a `<label for>` (`label::Label::new().for_id(..)` or `field::Label`). Link help text
with `.aria("describedby", "<description id>")`. Mark errors with `.invalid(true)`.

## Differences from shadcn

`render()` instead of `render(children)`, because `<input>` is a void element.
