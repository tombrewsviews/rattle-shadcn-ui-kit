# Label

Renders an accessible label associated with controls. Port of shadcn/ui `label` (new-york-v4).
**Port path A** (a native `<label>`; Radix Label adds nothing HTML lacks).

```rust
use castanet::{label::Label, text};
Label::new().for_id("email").render(&text("Email"));
```

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `Label` | `label::Label` | `<label>` | `label` |

Builders: `.for_id(id)` (`for="<id>"`) and the common builders. Inside a `field::Field`, use
`field::Label`, which adds the field's `group`/`peer` classes.

The `peer-disabled:` and `group-data-[disabled=true]:` styles apply when the label follows a
disabled control (`peer` class on the control) or sits in a disabled `Field`.
