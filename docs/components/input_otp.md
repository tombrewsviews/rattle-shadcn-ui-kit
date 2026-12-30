# Input OTP

Accessible one-time password component with copy paste functionality. Port of shadcn/ui
`input-otp` (new-york-v4), which wraps the `input-otp` library (MIT). **Port path C**:
`js/input_otp.js`.

```rust
use castanet::input_otp::{Group, InputOtp, Separator, Slot, REGEXP_ONLY_DIGITS};

let slots = |a: u32, b: u32| Group::new().render(&(a..b).map(|i| Slot::new().index(i).render()).collect::<String>());
InputOtp::new().max_length(6).name("code").pattern(REGEXP_ONLY_DIGITS)
    .aria("label", "One-time password")
    .render(&[slots(0, 3), Separator::new().render(), slots(3, 6)].concat());
```

## Parts

| shadcn | Castanet | Element | `data-slot` |
|---|---|---|---|
| `InputOTP` (`OTPInput`) | `input_otp::InputOtp` | container `<div data-input-otp-container>` + one `<input data-input-otp>` | `input-otp` (on the input) |
| `InputOTPGroup` | `input_otp::Group` | `<div>` | `input-otp-group` |
| `InputOTPSlot` | `input_otp::Slot` | `<div data-active data-index>` | `input-otp-slot` |
| `InputOTPSeparator` | `input_otp::Separator` | `<div role="separator">` + `minus` icon | `input-otp-separator` |

- `InputOtp`: `.max_length(n)` (default 6), `.pattern(regex)` (`REGEXP_ONLY_DIGITS`,
  `REGEXP_ONLY_CHARS`, `REGEXP_ONLY_DIGITS_AND_CHARS`), `.value()`, `.name()`, `.disabled(bool)`,
  `.container_class()` (upstream's `containerClassName`); the common builders go to the
  `<input>` (as upstream's props). Defaults `autocomplete="one-time-code"`, `inputmode="numeric"`
  (override with `.attr("inputmode", "text")` for letters).
- `Slot`: `.index(n)`, `.invalid(bool)`. `Group`, `Separator`: common builders.

## Behaviour and keyboard

One real input lies transparently over the slots (as the library does) and takes all input, so
autofill, paste, IME and form submission are native. The script mirrors it: each slot shows its
character; the slot at the selection gets `data-active="true"` (ring) and, when empty, a blinking
fake caret. Focus puts the caret at the end (or selects the last character when full); a filled
slot is overwritten when typed over; ← → move one slot; Backspace deletes; paste fills several
slots (truncated to `maxlength`); input not matching the pattern is rejected.

Events on the input: `castanet:value-change` (`detail.value`), `castanet:complete` when every slot
is filled.

## Differences from shadcn

- `onComplete` / `onChange` props → the events above; `render` prop / `OTPInputContext` → `Slot`
  plus the script.
- Without JS the slots stay empty (the transparent input still accepts and submits the code).
- `animate-caret-blink` (from shadcn's theme, not Tailwind) is a local
  `@keyframes castanet-caret-blink` with the same timing.
- The library's password-manager badge workarounds (`pushPasswordManagerStrategy`) are not ported.
