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
| `.output(id)`, `.close_popover_on_select(bool)` | Castanet extras for date pickers |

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
