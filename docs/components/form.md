# Form (documentation only)

shadcn's `form` wraps react-hook-form (`Form`, `FormField`, `FormItem`, `FormLabel`,
`FormControl`, `FormDescription`, `FormMessage`, `useFormField`): client-side form state and
validation. A server-rendered Rattle app validates on the server instead, so Castanet has no `form`
module: use [`field`](field.md) for the markup and render the server's errors with `field::Error`.

| shadcn | Castanet |
|---|---|
| `Form` / `FormField` | a plain `<form method="post">`; the server re-renders it with the errors |
| `FormItem` | `field::Field` (`.invalid(true)` sets `data-invalid`) |
| `FormLabel` | `field::Label` (`.for_id(id)`) |
| `FormControl` | the control itself (`Input`, `Textarea`, `Checkbox`, `Select` …) with `.invalid(true)` and `aria-describedby` |
| `FormDescription` | `field::Description` |
| `FormMessage` | `field::Error` (`.errors(&[..])`; renders nothing when empty) |

```rust
use castanet::field::{Description, Error, Field, Label};
use castanet::{input::Input, text};

let invalid = !errors.is_empty();
Field::new().invalid(invalid).render(&[
    Label::new().for_id("username").render(&text("Username")),
    Input::new().id("username").name("username").value(&value).invalid(invalid)
        .aria("describedby", "username-help username-error").render(),
    Description::new().id("username-help").render(&text("This is your public display name.")),
    Error::new().id("username-error").errors(&errors).render(""),
].concat());
```

Native constraint validation (`required`, `type="email"`, `pattern`) works on every Castanet
control, including the checkbox, radio group, switch and native select, because they are native
inputs.
