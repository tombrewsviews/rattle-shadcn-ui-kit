# Calendar

A date grid for choosing a day, several days or a range. Port of shadcn/ui `calendar`
(new-york-v4, a styled react-day-picker v9). **Port path C:** the grid is rendered on the server
with react-day-picker's structure and states; `js/calendar.js` re-renders it (identical markup)
when the month changes and handles selection and the keyboard. `calendar::Date` is a small,
panic-free date type.

```rust
use castanet::calendar::{Calendar, CaptionLayout, Date, Mode};

Calendar::new()
    .selected(Date::new(2025, 6, 12))
    .today(Date::new(2025, 6, 10))
    .name("due")
    .render();

Calendar::new()
    .mode(Mode::Range)
    .range(Date::new(2025, 6, 9), Some(Date::new(2025, 6, 26)))
    .number_of_months(2)
    .name("stay") // stay_from, stay_to
    .render();

// Date picker: a popover whose trigger shows the choice.
use castanet::{button::{Button, Variant}, icon, popover, text};
popover::Popover::new().render(&[
    popover::Trigger::new().apply(Button::new().variant(Variant::Outline))
        .render(&format!("<span id=\"dob-label\">{}</span>{}", text("Select date"), icon::chevron_down().render())),
    popover::Content::new().render(&Calendar::new().caption_layout(CaptionLayout::Dropdown)
        .output("dob-label").close_popover_on_select(true).name("dob").render()),
].concat());
```

## Date picker with input (Castanet extra)

shadcn's "date picker with input" (`calendar-28`, the date-picker docs): a text field you can type
in, with a calendar button inside it. Castanet composes it from the same parts as shadcn plus
`.input(id)`, which binds a single-mode calendar to the field (shadcn's `onSelect` → `setValue`
and the input's `onChange` → `setDate` / `setMonth`):

```rust
use castanet::calendar::{Calendar, CaptionLayout};
use castanet::{field, icon, input_group as ig, popover, text, Align};

let trigger = popover::Trigger::new()
    .apply(ig::Button::new().size(ig::Size::IconXs).aria("label", "Select date").button())
    .render(&icon::calendar().render());
let content = popover::Content::new().align(Align::End).align_offset(-8).side_offset(10).render(
    &Calendar::new().input("due").caption_layout(CaptionLayout::Dropdown).close_popover_on_select(true).render(),
);
field::Field::new().render(&[
    field::Label::new().for_id("due").render(&text("Due date")),
    ig::InputGroup::new().render(&[
        ig::Input::new().id("due").name("due").value("2025-06-01").placeholder("YYYY-MM-DD").render(),
        // `hidden`: the script shows it; without JS the field is a plain text input.
        ig::Addon::new().align(ig::Align::InlineEnd).attr("hidden", "")
            .render(&popover::Popover::new().render(&[trigger, content].concat())),
    ].concat()),
].concat());
```

| Action | Result |
|---|---|
| click a day (or Enter / Space) | the input gets `YYYY-MM-DD` (with `input` and `change` events); the popover closes (`close_popover_on_select`); clicking the chosen day again clears it |
| type a complete date (`YYYY-MM-DD` or `YYYYMMDD`) | the calendar selects it and shows its month; an incomplete value (`2027-02-3` on the way to `-30`) leaves it alone; an invalid value on change clears the selection |
| a date outside `min` / `max` | not selected; the calendar shows the nearest bound's month |
| ArrowDown or Alt+ArrowDown in the input | opens the popover; moving into it is not leaving the field, so a half-typed value's message waits until the field is left (on close, or the next blur) |
| popover opens | the grid shows the input's date and focus is on it; a date outside `min` / `max`: the nearest bound; with no date, today's month (or the month of `min` / `max` when today is outside them) and today, else the first enabled day; with no enabled day at all, the popover content itself (Esc still closes) |
| Esc, or a pick, after opening from the input | closes; focus returns to the input (opened with the button: to the button, as Radix) |
| input `min` / `max` (`YYYY-MM-DD`) | days outside are disabled (read on every render, so an app can change them, e.g. a "to" field's `min` from its "from" field) |

The value posted is the input's (give the input the `name`, not the calendar). A hidden
`input-group-addon` that holds the calendar's popover is shown by the script.

### Date input formatter

Any input bound with `.input(id)`, or any `<input data-castanet-date-input>`
(`Input::new().data("castanet-date-input", "")`), is formatted and checked as a `YYYY-MM-DD`
date (it also gets `inputmode="numeric"`, `autocomplete="off"` and `maxlength="10"` unless set):

- **Typing** at the end of the field adds the dashes: `2027` → `2027-`, `2027-01` → `2027-01-`;
  `/` or `.` become `-`, no double dashes. Backspace is never undone. A paste of a full date is
  normalised at once.
- **On change** (blur) `2027-1-5`, `2027/1/5`, `2027.1.5`, `20270105` and surrounding spaces
  become `2027-01-05`. Empty is valid (use `required` for that).
- **Invalid** (malformed, impossible like `2027-02-30`, or outside `min` / `max`): the input gets
  `aria-invalid="true"`, its `Field` `data-invalid="true"` and a `FieldError`
  (`<div role="alert" data-slot="field-error" data-castanet-date-error>`, appended to the Field,
  else after the input group) whose id is added to `aria-describedby`. Messages:
  "Enter a date as YYYY-MM-DD.", "Enter a month from 01 to 12.", "Enter a day from 01 to 31.",
  "February 2027 has only 28 days.", "Choose a date on or after
  2027-01-05." / "… on or before …". The message clears as soon as the value is valid (also while
  typing) and never appears mid-typing. Attributes the page set itself (a server error's
  `aria-invalid` / `data-invalid`) are left as they were.
- **Submit**: every date input in the form is normalised; while one is invalid the submit is
  stopped (`preventDefault` + `stopPropagation` in the window's capture phase, so before
  document-level submit handlers such as `data-confirm`'s dialog) and the first invalid one is
  focused. A submitter with `formnovalidate` skips the check. The server's own check stays
  authoritative.
- In a `Toolbar` a message hangs under its field; when the next field has one too, the first wraps
  inside its own field and the toolbar reserves two lines, so the two never overlap.
- `data-castanet-date-input="quiet"`: formats and normalises, shows no message and doesn't stop
  submits (for apps with their own error display, e.g. a grid).

JS API: `Castanet.dateInput.attach(input)` (for inputs added later; `Castanet.init` also does it),
`Castanet.dateInput.check(input)` (normalises, shows / clears the message, returns it or `""`),
`Castanet.dateInput.parse(text)` → `{ iso, error }` (`iso` is `""` for an empty value and `null`
when invalid).

A calendar built in JS for an input needs only its root: `<div class="cn-calendar group/calendar"
data-slot="calendar" data-mode="single" data-caption-layout="dropdown" data-input="<id>"
data-close-popover="true"><div class="cn-calendar-months"></div></div>` inside a popover's
content, then `Castanet.init(container)`: the script renders the month. The whole picker, as the
Rust builders render it (build it in this shape to get the same wiring):

```html
<div class="cn-input-group group/input-group" role="group" data-slot="input-group">
  <input id="due" class="cn-input cn-input-group-control" data-slot="input-group-control" placeholder="YYYY-MM-DD">
  <div class="cn-input-group-addon" role="group" data-slot="input-group-addon" data-align="inline-end">
    <div class="cn-popover" data-slot="popover">
      <button type="button" class="cn-button cn-input-group-button" data-slot="button" data-variant="ghost" data-size="icon-xs"
              data-castanet-trigger="popover" aria-haspopup="dialog" aria-expanded="false" data-state="closed" aria-label="Select date: Due">…icon…</button>
      <div class="cn-popover-content" popover="manual" role="dialog" tabindex="-1" data-slot="popover-content" data-state="closed"
           data-side="bottom" data-align="end" data-side-offset="10" data-align-offset="-8">
        …the calendar root above…
      </div>
    </div>
  </div>
</div>
```

The input-group button may take `tabindex="-1"` (a grid that keeps Tab for cell-to-cell moves);
ArrowDown in the input still opens the calendar.

Differences from shadcn: the field shows ISO dates (shadcn's example shows "June 01, 2025" and
parses with `new Date()`); focus on open goes to the date rather than the first control (the
month dropdown); English messages only.

## Parts and builders

| shadcn | Castanet | Notes |
|---|---|---|
| `Calendar` | `Calendar` | `<div data-slot="calendar">`; `render()` takes no children |
| `CalendarDayButton` | `DayButton` | the ghost icon `Button` of a day: `render(date, DayState, children)` |
| react-day-picker parts | rendered by `Calendar` | `cn-calendar-months / -month / -nav / -button-previous / -button-next / -month-caption / -caption-label / -dropdowns / -dropdown-root / -dropdown / -month-grid / -weekdays / -weekday / -week / -week-number(-header) / -day` |

| Builder | shadcn / react-day-picker prop |
|---|---|
| `.mode(Mode::Single \| Multiple \| Range)` | `mode` |
| `.selected(Date)`, `.selected_dates(&[Date])`, `.range(from, Option<to>)` | `selected` |
| `.required(bool)` | `required` |
| `.month(y, m)` | `defaultMonth` (default: the selection, else today) |
| `.today(Date)` | `today` (default: the browser's date, set by the script) |
| `.show_outside_days(bool)` (true) | `showOutsideDays` |
| `.caption_layout(CaptionLayout::Label \| Dropdown \| DropdownMonths \| DropdownYears)` | `captionLayout` |
| `.button_variant(button::Variant)` (ghost) | `buttonVariant` |
| `.week_starts_on(0..=6)` | `weekStartsOn` |
| `.show_week_number(bool)` | `showWeekNumber` |
| `.number_of_months(n)` | `numberOfMonths` |
| `.fixed_weeks(bool)` | `fixedWeeks` |
| `.disabled_dates(&[..])`, `.disabled_before(d)`, `.disabled_after(d)`, `.disabled_weekdays(&[0, 6])` | `disabled` matchers |
| `.start_month(y, m)`, `.end_month(y, m)` | `startMonth` / `endMonth` (navigation and dropdown bounds) |
| `.name(n)` | hidden inputs: single `n`, multiple one `n` per date, range `n_from` / `n_to` |
| `.output(id)`, `.close_popover_on_select(bool)`, `.input(id)` | Castanet extras for date pickers (see above) |

`DayState` (`selected`, `today`, `outside`, `disabled`, `range_start`, `range_middle`,
`range_end`, `focus_target`) is the state `DayButton::render` draws.

### `Date`

A proleptic Gregorian date that is always valid and whose maths never panics:
`Date::new(y, m, d)` (clamps the month to 1–12 and the day to the month), `Date::parse("YYYY-MM-DD")`
(also `"YYYY-MM"`; `None` if malformed), `.year() .month() .day()`, `.iso()`, `.iso_month()`,
`.days()` / `Date::from_days(n)` (days since 1970-01-01), `.weekday()` (0 = Sunday),
`.add_days(n)`, `.add_months(n)` (clamps the day), `.first_of_month()`. Results past the `i32`
years saturate. Also `days_in_month(y, m)` and `format_long(d)` ("Monday, June 2nd, 2025").
The year dropdown lists at most 1000 years either side of the shown month.

Day cells carry react-day-picker's modifiers as attributes: `data-day="YYYY-MM-DD"`,
`data-today`, `data-selected` + `aria-selected`, `data-outside`, `data-disabled`, `data-hidden`,
`data-range-start / -middle / -end`, `data-focused`; the day button has shadcn's
`data-selected-single` / `data-range-*` `"true"`/`"false"`. Class strings are shadcn's, applied to
these attributes.

## Keyboard and pointer (WAI-ARIA date grid)

| Key / action | Result |
|---|---|
| ← → | previous / next day (mirrored in RTL) |
| ↑ ↓ | previous / next week |
| Home / End | first / last day of the week |
| PageUp / PageDown | previous / next month (Shift: year) |
| Enter, Space, click | select: single toggles (not when `required`), multiple toggles each day, range picks start then end (react-day-picker's `addToRange`) |
| previous / next buttons, month / year dropdowns | change the month |

Disabled days are skipped; moving past the shown months navigates; navigation stops at
`start_month` / `end_month`. One day button is in the tab order (the selected day, else today,
else the first enabled day); `aria-label`s read like react-day-picker ("Today, Tuesday, June 10th,
2025, selected").

## Events

On the root, bubbling: `castanet:value-change` with `detail.value` (single `"YYYY-MM-DD"` or `""`,
multiple an array, range `{ from, to }`) and `castanet:month-change` with `detail.month` (`"YYYY-MM"`).

## Differences from shadcn

- English only (react-day-picker formats with date-fns locales). Labels follow its defaults:
  "Go to the Previous Month", "Choose the Month", "PPPP" day labels; outputs use "PPP" (single)
  and "LLL dd, y" (range), as shadcn's date picker examples do.
- `data-day` is an ISO date (react-day-picker uses `toLocaleDateString()`).
- The month / year dropdowns are native `<select>`s styled as in shadcn (react-day-picker uses
  them too), each over a label that shows the value.
- No `onSelect`/`onMonthChange` props: listen for the events or read the hidden inputs.
- Week numbers follow date-fns `getWeek` with the default `firstWeekContainsDate` of 1.
