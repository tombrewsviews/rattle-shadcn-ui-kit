# Components

All 61 shadcn/ui new-york-v4 components. 59 have a Rattle module (`castanet::<module>`); `direction` and
`form` are documentation only. Plus three Castanet modules: `core`, `icon` and `layout`.
(The registry index lists a 62nd entry, `toast`, whose `ui/toast.tsx` is absent from new-york-v4:
shadcn deprecated it in favour of `sonner`, which is ported instead.)

**Port path** (see docs/CONVENTIONS.md): **A** HTML + CSS only · **B** a native platform feature
(`<dialog>`, `popover`, `<details>`) with the shared helpers in `js/00-core.js` · **C** a small
vanilla script `js/<module>.js` · **D** impractical: substitute (noted).

**Status**: `ported` = Rattle parts + CSS + JS (if any) + demo page + browser tests + unit tests +
docs page. All 59 modules are ported; each docs page lists its differences from shadcn.

Upstream parts are listed with shadcn's names; the Rust part drops the component prefix
(`CardHeader` → `card::Header`, the root keeps its name: `card::Card`).

| Component | Module | Parts (shadcn exports → Castanet) | Variants / props upstream | Port | Status | Notes |
|---|---|---|---|---|---|---|
| accordion | `accordion` | Accordion, AccordionItem, AccordionTrigger, AccordionContent | none (Radix `type` single/multiple) | B (+ JS) | **ported** [docs](components/accordion.md) |  |
| alert | `alert` | Alert, AlertTitle, AlertDescription | cva variant=[**default**, destructive] | A | **ported** [docs](components/alert.md) |  |
| alert-dialog | `alert_dialog` | AlertDialog, …Trigger, …Portal, …Overlay, …Content, …Header, …Footer, …Media, …Title, …Description, …Action, …Cancel | props size=[**default**, sm] → data-size (on content, action, cancel) | B | **ported** [docs](components/alert_dialog.md) | Reuses `Castanet.modal` (outside click off, focus on Cancel). Only the opener of a shared dialog is `aria-expanded`. |
| aspect-ratio | `aspect_ratio` | AspectRatio | none | A (+ small JS) | **ported** [docs](components/aspect_ratio.md) |  |
| attachment | `attachment` | Attachment, AttachmentGroup, …Media, …Content, …Title, …Description, …Actions, …Action, …Trigger | cva size=[default, sm, xs], orientation=[horizontal, vertical] (no defaultVariants in cva; prop defaults default/horizontal); media variant=[**icon**, image]; data-state (upload state); Action size default icon-xs | A | **ported** [docs](components/attachment.md) |  |
| avatar | `avatar` | Avatar, AvatarImage, AvatarFallback, AvatarBadge, AvatarGroup, AvatarGroupCount | props size=[**default**, sm, lg] | A (+ small JS) | **ported** [docs](components/avatar.md) |  |
| badge | `badge` | Badge, badgeVariants | cva variant=[**default**, secondary, destructive, outline, ghost, link] | A | **ported** [docs](components/badge.md) |  |
| breadcrumb | `breadcrumb` | Breadcrumb, …List, …Item, …Link, …Page, …Separator, …Ellipsis | none | A | **ported** [docs](components/breadcrumb.md) |  |
| bubble | `bubble` | BubbleGroup, Bubble, BubbleContent, BubbleReactions | cva variant=[**default**, secondary, muted, tinted, outline, ghost, destructive]; reactions side=[top, **bottom**], align=[start, **end**]; bubble props align/side | A | **ported** [docs](components/bubble.md) |  |
| button | `button` | `Button` | cva variant=[**default**, destructive, outline, secondary, ghost, link]; size=[**default**, xs, sm, lg, icon, icon-xs, icon-sm, icon-lg]; emits data-variant and data-size | A | **ported** [docs](components/button.md) | Reference for path A: variants, sizes, `.href()` → `<a>`. |
| button-group | `button_group` | ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants | cva orientation=[**horizontal**, vertical]; Separator defaults to vertical | A | **ported** [docs](components/button_group.md) |  |
| calendar | `calendar` | Calendar, CalendarDayButton | data-day, data-selected-single, data-range-start/-middle/-end; `--cell-size` | C | **ported** [docs](components/calendar.md) | Server-rendered react-day-picker grid; JS re-renders on month change. Castanet extras: `.output(id)`, `.close_popover_on_select`, `.input(id)` (date picker with input) and the date input formatter (`data-castanet-date-input`, `Castanet.dateInput`). |
| card | `card` | `Card`, `Header`, `Title`, `Description`, `Action`, `Content`, `Footer` | none in new-york-v4 (vega has `data-size=sm`) | A | **ported** [docs](components/card.md) | Reference for a multi-part A component. |
| carousel | `carousel` | Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, type CarouselApi | props orientation=[**horizontal**, vertical] | B/C | **ported** [docs](components/carousel.md) | Native scroll-snap viewport + JS buttons, keys, drag. |
| chart | `chart` | ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle | ChartConfig sets `--color-<key>` | D | **ported** [docs](components/chart.md) | Substitute: `ChartContainer` + `--chart-N` tokens + server-side SVG bar/line/area charts. |
| checkbox | `checkbox` | Checkbox | none | A (+ JS state sync) | **ported** [docs](components/checkbox.md) | Native `<input type=checkbox>`; `data-state` mirrored by `Castanet.syncChecked`. |
| collapsible | `collapsible` | Collapsible, CollapsibleTrigger, CollapsibleContent | none | B (+ JS) | **ported** [docs](components/collapsible.md) |  |
| combobox | `combobox` | Combobox, …Input, …Content, …List, …Item, …Group, …Label, …Collection, …Empty, …Separator, …Chips, …Chip, …ChipsInput, …Trigger, …Value, useComboboxAnchor | data-chips | C | **ported** [docs](components/combobox.md) | Base UI state attributes and CSS variables. |
| command | `command` | Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandShortcut, CommandSeparator | CommandDialog showCloseButton=true | C | **ported** [docs](components/command.md) | cmdk behaviour with command-score ranking. |
| context-menu | `context_menu` | ContextMenu, …Trigger, …Content, …Item, …CheckboxItem, …RadioItem, …Label, …Separator, …Shortcut, …Group, …Portal, …Sub, …SubContent, …SubTrigger, …RadioGroup | Item variant=[**default**, destructive] (data-variant), inset (data-inset) on Item/Label/SubTrigger | C | **ported** [docs](components/context_menu.md) | Runs on `Castanet.menuTree` (shared with dropdown_menu and menubar). Non-modal, unlike Radix. |
| dialog | `dialog` | `Dialog`, `Trigger`, `Content`, `Header`, `Footer`, `Title`, `Description`, `Close` | Content showCloseButton=true; Footer showCloseButton=false | B | **ported** [docs](components/dialog.md) | Reference for path B (native `<dialog>`, `Castanet.modal`). Portal/Overlay → top layer / `::backdrop`. |
| direction | — | DirectionProvider, useDirection | none | A | doc-only [docs](components/direction.md) | Doc-only: use the `dir` attribute. No module. |
| drawer | `drawer` | Drawer, DrawerPortal, DrawerOverlay, DrawerTrigger, DrawerClose, DrawerContent, DrawerHeader, DrawerFooter, DrawerTitle, DrawerDescription | direction via vaul (data-vaul-drawer-direction) | B | **ported** [docs](components/drawer.md) | Bottom-sheet `<dialog>` with vaul's animation; no drag-to-dismiss. |
| dropdown-menu | `dropdown_menu` | `DropdownMenu`, `Trigger`, `Content`, `Group`, `Label`, `Item`, `CheckboxItem`, `RadioGroup`, `RadioItem`, `Separator`, `Shortcut`, `Sub`, `SubTrigger`, `SubContent` | Item variant=[**default**, destructive]; inset | C | **ported** [docs](components/dropdown_menu.md) | Reference for path C (popover + JS). Portal → top layer. |
| empty | `empty` | Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent | cva EmptyMedia variant=[**default**, icon] | A | **ported** [docs](components/empty.md) |  |
| field | `field` | `Field`, `Label`, `Description`, `Error`, `Group`, `Set`, `Legend`, `Separator`, `Content`, `Title` | cva orientation=[**vertical**, horizontal, responsive]; Legend variant=[legend, label]; data-invalid via `[data-invalid]` / `aria-invalid` | A | **ported** [docs](components/field.md) | Replaces `form` (server validation). |
| form | — | useFormField, Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField | data-error | D | doc-only [docs](components/form.md) | Doc-only: use `field` + server validation. No module. |
| hover-card | `hover_card` | HoverCard, HoverCardTrigger, HoverCardContent | none (side/align via Radix) | B | **ported** [docs](components/hover_card.md) | `Castanet.position` + `Castanet.floating`; hover/focus delays (700/300 ms). |
| input | `input` | `Input` | none | A | **ported** [docs](components/input.md) |  |
| input-group | `input_group` | InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupInput, InputGroupTextarea | cva addon align=[**inline-start**, inline-end, block-start, block-end]; button size=[**xs**, sm, icon-xs, icon-sm] | A (+ small JS) | **ported** [docs](components/input_group.md) | `Button::button()` hands the configured button to asChild parts (`popover::Trigger::apply`). |
| input-otp | `input_otp` | InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator | data-active on slot | C | **ported** [docs](components/input_otp.md) | Transparent input over the slots (input-otp's approach). |
| item | `item` | Item, ItemMedia, ItemContent, ItemActions, ItemGroup, ItemSeparator, ItemTitle, ItemDescription, ItemHeader, ItemFooter | cva variant=[**default**, outline, muted], size=[**default**, sm]; media variant=[**default**, icon, image] | A | **ported** [docs](components/item.md) |  |
| kbd | `kbd` | Kbd, KbdGroup | none | A | **ported** [docs](components/kbd.md) |  |
| label | `label` | `Label` | none | A | **ported** [docs](components/label.md) |  |
| marker | `marker` | Marker, MarkerIcon, MarkerContent, markerVariants | cva variant=[default, separator, border] (no cva default) | A | **ported** [docs](components/marker.md) |  |
| menubar | `menubar` | Menubar, …Portal, …Menu, …Trigger, …Content, …Group, …Separator, …Label, …Item, …Shortcut, …CheckboxItem, …RadioGroup, …RadioItem, …Sub, …SubTrigger, …SubContent | Item variant=[**default**, destructive]; inset | C | **ported** [docs](components/menubar.md) | Runs on `Castanet.menuTree`; WAI-ARIA menubar keyboard. |
| message | `message` | MessageGroup, Message, MessageAvatar, MessageContent, MessageHeader, MessageFooter | props align=[start, end] (data-align) | A | **ported** [docs](components/message.md) |  |
| message-scroller | `message_scroller` | MessageScrollerProvider, MessageScroller, …Viewport, …Content, …Item, …Button, useMessageScroller(+Scrollable, Visibility) | Button variant=secondary, size=icon-sm | C | **ported** [docs](components/message_scroller.md) | Behaviour rebuilt from the documented contract (no upstream source). |
| native-select | `native_select` | NativeSelect, NativeSelectOptGroup, NativeSelectOption | props size=[sm, **default**] | A | **ported** [docs](components/native_select.md) |  |
| navigation-menu | `navigation_menu` | NavigationMenu, …List, …Item, …Content, …Trigger, …Link, …Indicator, …Viewport, navigationMenuTriggerStyle | navigationMenuTriggerStyle (cva, no variants); viewport=true prop (data-viewport) | C | **ported** [docs](components/navigation_menu.md) | Shared animated viewport, Radix hover delays. |
| pagination | `pagination` | Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationPrevious, PaginationNext, PaginationEllipsis | Link isActive (data-active) + size via buttonVariants | A | **ported** [docs](components/pagination.md) |  |
| popover | `popover` | Popover, PopoverTrigger, PopoverContent, PopoverAnchor, PopoverHeader, PopoverTitle, PopoverDescription | align/sideOffset props | B | **ported** [docs](components/popover.md) | `popover` attribute + `Castanet.floating`; JS API `Castanet.popover.open/close`. |
| progress | `progress` | Progress | value | A (+ small JS) | **ported** [docs](components/progress.md) |  |
| radio-group | `radio_group` | RadioGroup, RadioGroupItem | none | A (+ JS state sync) | **ported** [docs](components/radio_group.md) | Native radios; `data-state` mirrored by `Castanet.syncChecked`. |
| resizable | `resizable` | ResizablePanelGroup, ResizablePanel, ResizableHandle | handle withHandle | C | **ported** [docs](components/resizable.md) | Pointer + WAI-ARIA window-splitter keyboard. |
| scroll-area | `scroll_area` | ScrollArea, ScrollBar | ScrollBar orientation | A (+ JS bars) | **ported** [docs](components/scroll_area.md) |  |
| select | `select` | Select, SelectGroup, SelectValue, SelectTrigger, SelectContent, SelectLabel, SelectItem, SelectSeparator, SelectScrollUpButton, SelectScrollDownButton | Trigger size=[sm, **default**] (data-size) | C | **ported** [docs](components/select.md) | Custom listbox in a `popover="manual"` element (as Radix), hidden input for forms. |
| separator | `separator` | Separator | orientation, decorative | A | **ported** [docs](components/separator.md) |  |
| sheet | `sheet` | Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription | Content side=[top, **right**, bottom, left] (default right per docs **[unverified]**) | B | **ported** [docs](components/sheet.md) | Reuses `Castanet.modal`; side variants via `data-side`. |
| sidebar | `sidebar` | Sidebar, SidebarProvider, SidebarTrigger, SidebarRail, SidebarInset, SidebarInput, SidebarHeader, SidebarFooter, SidebarSeparator, SidebarContent, SidebarGroup, …GroupLabel, …GroupAction, …GroupContent, SidebarMenu, …MenuItem, …MenuButton, …MenuAction, …MenuBadge, …MenuSkeleton, …MenuSub, …MenuSubItem, …MenuSubButton, useSidebar | Sidebar side=[left, right], variant=[sidebar, floating, inset], collapsible=[offcanvas, icon, none]; data-state expanded/collapsed; cva MenuButton variant=[**default**, outline], size=[**default**, sm, lg]; MenuSubButton size=[sm, md]; isActive. Constants: cookie `sidebar_state` (7 days), width 16rem / mobile 18rem / icon 3rem, shortcut Ctrl/Cmd+B, mobile breakpoint 768px (`hooks/use-mobile.ts`); mobile view uses Sheet | C | **ported** [docs](components/sidebar.md) | All 23 parts; cookie state, Ctrl/⌘+B, mobile sheet below 768px. |
| skeleton | `skeleton` | Skeleton | none | A | **ported** [docs](components/skeleton.md) |  |
| slider | `slider` | Slider | min/max/value array | C | **ported** [docs](components/slider.md) | Range/multiple thumbs, vertical, inverted, rtl. |
| sonner | `sonner` | Toaster | theme from next-themes; icons map | C | **ported** [docs](components/sonner.md) | Toast queue (`Castanet.toast`), sonner's styles reproduced. |
| spinner | `spinner` | Spinner | none | A | **ported** [docs](components/spinner.md) |  |
| switch | `switch` | Switch | props size=[sm, **default**] | A (+ small JS) | **ported** [docs](components/switch.md) | Native checkbox with `role=switch`; Enter toggles. |
| table | `table` | Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption | none | A | **ported** [docs](components/table.md) |  |
| tabs | `tabs` | Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants | cva list variant=[**default**, line]; Tabs orientation=[**horizontal**, vertical] (data-orientation) | C | **ported** [docs](components/tabs.md) | WAI-ARIA tabs, automatic or manual activation. |
| textarea | `textarea` | Textarea | none | A | **ported** [docs](components/textarea.md) |  |
| toggle | `toggle` | Toggle, toggleVariants | cva variant=[**default**, outline], size=[**default**, sm, lg] | A (+ small JS) | **ported** [docs](components/toggle.md) |  |
| toggle-group | `toggle_group` | ToggleGroup, ToggleGroupItem | reuses toggleVariants; spacing (number, default 0 → `--gap`), data-spacing/variant/size | C | **ported** [docs](components/toggle_group.md) |  |
| tooltip | `tooltip` | TooltipProvider, Tooltip, TooltipTrigger, TooltipContent | sideOffset; arrow | B | **ported** [docs](components/tooltip.md) | `Castanet.position` + `Castanet.floating`; delay, skip delay, grace area. |

## Castanet modules

| Module | What | Status |
|---|---|---|
| `core` | `Attrs`, `esc`, `text`, `cn`, `safe_url`, `safe_src`, `element`, `void_element`, `Side`, `Align`, `Orientation`, `common_builders!` (plus the internal `modal_trigger!` / `modal_close!`) | done |
| `icon` | `Icon` builder + 68 bundled Lucide icons (`icon::check()` …) + `Icon::custom` | done ([docs](components/icon.md)) |
| `layout` | `Stack`, `Inline`, `Toolbar` (Castanet extra, alignment rule) | done ([docs](components/layout.md)) |

