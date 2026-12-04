# TimeKeep UI

How TimeKeep looks, and the rules that keep it that way. The theme is in `packages/ui/src/styles/globals.css`; the rules below are checked by tests, named with each rule.

## The idea

TimeKeep takes its look from punch clocks and time cards: cool paper, ink, one working colour, and figures that line up. One element is allowed to be bold, the running timer. Everything else is quiet: a border and space separate regions, there are no shadows on the page, and colour means something or is not there.

## Colour

Token names follow shadcn/ui, so its components work unchanged. Values are hex (or `rgba()`), so the contrast check can read them.

| Token                 | Light                                             | Dark                                              | What it is for                             |
| --------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------ |
| `background`          | `#F6F7F9`                                         | `#12161C`                                         | the page                                   |
| `card`                | `#FFFFFF`                                         | `#181D24`                                         | a framed region                            |
| `popover`             | `#FFFFFF`                                         | `#1C222A`                                         | what floats                                |
| `foreground`          | `#1E2430`                                         | `#E6E9EE`                                         | text                                       |
| `muted-foreground`    | `#5B6472`                                         | `#A3ABB7`                                         | secondary text                             |
| `muted` / `secondary` | `#EDEFF2` / `#E9ECF0`                             | `#20262E` / `#242B34`                             | quiet fills                                |
| `accent`              | `#E3F0EE`                                         | `#1E3331`                                         | hover and selection                        |
| `border`              | `#DCE0E6`                                         | `rgba(255,255,255,0.09)`                          | the one line between regions               |
| `primary`, `ring`     | `#0F6E66`                                         | `#3FB8AC`                                         | what the person can act on; the focus ring |
| `primary-foreground`  | `#FFFFFF`                                         | `#0B1F1D`                                         | text on the primary                        |
| `destructive`         | `#B42318`                                         | `#F0776A`                                         | deleting, errors                           |
| `live`                | `#D9910B`                                         | `#F0B23A`                                         | time is running (see below)                |
| `live-foreground`     | `#1E1400`                                         | `#2A1C00`                                         | text on `live`                             |
| `live-line`           | `#B07400`                                         | `#F0B23A`                                         | the same amber as a thin line              |
| `chart-1` … `chart-5` | `#0F6E66` `#3E6FA8` `#6F8231` `#A8553D` `#5B6472` | `#3FB8AC` `#6FA3DB` `#A9BC62` `#E08A6E` `#9AA4B2` | the primary, steel, olive, brick, slate    |

Charts never use amber, purple or pink: amber is taken, and a chart is never "live".

### Contrast

`pnpm contrast:check` (`scripts/check-contrast.mts`, a CI step) reads the tokens and fails under WCAG AA: 18 text pairs at 4.5:1 and 9 graphic pairs at 3:1, in both themes. Some of what it prints:

| Pair                                   | Light           | Dark            |
| -------------------------------------- | --------------- | --------------- |
| text on the page                       | 14.51:1         | 14.91:1         |
| secondary text on the page / on a card | 5.58:1 / 5.98:1 | 7.83:1 / 7.31:1 |
| primary on the page / on a card        | 5.69:1 / 6.10:1 | 7.49:1 / 6.99:1 |
| text on the primary                    | 6.10:1          | 7.05:1          |
| text on `live`                         | 6.93:1          | 8.80:1          |
| `live-line` on the page / on a card    | 3.67:1 / 3.93:1 | 9.62:1 / 8.98:1 |

A new token pair that carries text goes into the script's list.

## The live colour

`--live` means **time is running**, and nothing else. It appears in exactly these places:

- the running timer: the chip in the top bar (`components/shell/timer-chip.tsx`), and the timer bar (`components/tracker/timer-bar.tsx`): a 2px `live-line` top edge, a 6px dot beside the clock that beats once a second (still under reduced motion), and Stop as a `live` fill;
- the running entry on today's day ribbon (`components/tracker/day-ribbon.tsx`), a `live-line` block that grows;
- the calendar's now-line (`components/calendar/now-line.tsx`), as `live-line`;
- the dot beside what someone is tracking now on the dashboard's Team table (`components/dashboard/live-dot.tsx`).

`apps/web/src/live-token.test.ts` fails on a use anywhere else, and on any raw amber, yellow or orange utility: a warning, a draft notice or a star in amber would be a second meaning. Near-limit budgets are ink, a draft notice is the accent tint, a favourite is the primary. A project's own colour is data (the palette in `packages/core/src/colors.ts` has an amber) and is left alone. A second meaning would cost the colour its first, so to add a place, change this list first, then the test's.

`live` is a fill with `live-foreground` text on it; amber text on a light surface does not pass contrast, which is why the dot's label is ink. `live-line` is the amber darkened for the light theme, so a 2px line clears 3:1.

## Type

IBM Plex Sans (400, 500, 600) for the interface, and IBM Plex Sans Condensed (600) as `font-display` for clocks and totals, both through `next/font/google`. In both, every digit has one width, so a ticking timer and a column of totals do not shift.

The scale is closed. These are the only sizes; Tailwind's other names (`text-lg`, `text-3xl`, …) are cleared in the theme and generate nothing.

| Class             | Size | Line height | Used for                                        |
| ----------------- | ---- | ----------- | ----------------------------------------------- |
| `text-xs`         | 12   | 1.5         | labels, captions; nothing is smaller            |
| `text-meta`       | 13   | 1.5         | secondary lines, the timer chip                 |
| `text-sm`         | 14   | 1.5         | body: tables, forms, menus                      |
| `text-base`       | 16   | 1.5         | section and dialog headings (600)               |
| `text-xl`         | 20   | 1.2         | page titles (600)                               |
| `text-2xl`        | 28   | 1.2         | the kiosk's clock and keypad |
| `text-display`    | 32   | 1.2         | report totals, in `font-display`                |
| `text-display-lg` | 48   | 1.1         | the dashboard's period total, in `font-display` |

`apps/web/src/ui-scale.test.ts` fails on a size class outside the scale, a pixel size, or an inline `fontSize` under 12 (chart axes), in `apps/web/src` or `packages/ui/src`. `cn` knows the three added names as sizes (`packages/ui/src/lib/utils.ts`).

## Radius and depth

- 6px on controls (`rounded-md`), 10px on what floats or frames a region (`rounded-lg`, `rounded-xl`: dialogs, popovers, menus, cards), 4px on small marks. Table rows have none.
- A selected tab or segment is the card fill inside one border.
- Shadows only on what floats: popovers, menus, tooltips, dialogs, sheets, and the tracker's two floating layers. Bars, cards and controls are separated by a border and space. The same test fails on a shadow class anywhere else.

## Layout

- The sidebar's section labels are sentence case, 12/500, muted. An item is muted until it is the page: then ink text with a 2px primary bar on its left edge, never a filled pill.
- Content starts at the sidebar's edge with one 32px gutter (16px under 768px) and stops at 1200px. It is not centred in what is left: the eye has one left edge to return to.
- A page of wide tables takes the full width: `<PageHeader wide>` (reports, timesheet, team, the schedule grid).
- `PageHeader` (`components/page-header.tsx`) is the head of every workspace page: the title at 20/600, at most one line saying what the page is for, actions on the right (under the title on a phone). `mark` and `meta` sit beside the title, outside the heading. Pages do not write their own `h1`.
- While a timer runs, the top bar shows an amber chip with its clock and description on every page; it opens the tracker.

## The tracker

This is where the design spends its boldness: the running clock.

- **The timer bar** stays under the top bar while the list scrolls. Its clock is the hero: `font-display` at 32, muted while nothing runs, ink while time does.
- **One filled button.** Start/Stop is the only filled button on the page; while time runs it reads Stop in the live colour. Everything else on the tracker (the empty state's button, "Submit for approval") is an outline.
- The description has no border and is 16px. Project, tags and billable are quiet icon buttons that show their value once set (a project as its colour dot and name).
- What is done to the list as a whole (Import, Bulk edit) is in one "⋯" menu at the right end of the list's header.
- On a phone the description has the first row; pickers, clock and Start share the second.
- **The day ribbon** (`components/tracker/day-ribbon.tsx`, maths in core `day-ribbon.ts`) is the shape of a day: a 4px strip for 00:00–24:00 in the viewer's timezone on every day header, between the date and the day's total (`font-display` at 20). Each entry is a block in its project's colour (muted without one), placed by the wall clock as on the calendar, so 12:00 is the middle on a 23- or 25-hour day too; an entry that crosses midnight is clipped to each day it touches; overlapping blocks are see-through. The running timer is a `live-line` block that grows. The viewer's timer is never drawn on another person's days. The strip is `aria-hidden` and the ribbon's accessible name is a summary in words ("6 entries, 7:30 tracked between 08:10 and 18:40"). A pointer on a block opens its description, project and times; the keyboard stops once per day, on the ribbon, and opens the day's list.
- A week's header is its label and its total, with no box.
- **Entry rows** have no line of their own: a week is one frame, a hairline separates its days, and a row has 12px above and below. From 1400px every row keeps the same columns (description, project, tags, billable, start–end, duration at 14/600); narrower, a row wraps. Continue and the row menu appear on hover or focus; they hide only where a pointer can hover, so on touch they are always shown.

### Timesheet

Today's column has a faint primary tint and a primary date label. Cells are 44px tall with tabular figures; the totals row and column are 600. The grid scrolls inside its own frame, both ways, with the header row and the first column pinned (solid fills, so nothing shows through); on a phone the first column narrows to leave the days most of the width.

### Calendar

An entry is a block with a 3px left edge in its project's colour and a fill tinted with it. The now-line is `live-line` with a dot, and the calendar opens with it in the middle of the view. The working day (08:00–18:00 for everyone until there is a working-hours setting) is a shade lighter than the hours around it: the card fill on the page's, the lighter of the two in both themes.

### Dashboard

The Me tab opens with the period in one figure, `font-display` at 48, and one 14px line saying what it is made of ("14:30:00 billable · $1,310.00 · mostly Mobile app"; the amount only for people who see amounts). No frame and no tiles: identical boxes say nothing about which number matters. Below it is the page's one border, around the days as bars in the primary (today's label is ink and says "Today") and "Most tracked" beside them: each item with its project's colour dot, its time, and a hairline for its share of the longest. The top project's budget, when it has one, sits under its first item.

The Team tab is a table, never an avatar grid: the person, what they are doing now (the live dot and what they are tracking, or their latest entry in muted text), today's total and this week's. It is always those two ranges; the range menu belongs to the Me tab.

## Reports

- **Tabs.** Summary, Detailed and Weekly are the tabs. The other reports (Profit, Expenses, Audit, Attendance, Assignments) and the Exports and Shared reports pages are links in a "More reports" menu at the end of the row; on one of those reports the menu's button is the current tab and carries the report's name. Every report keeps its URL, and a change of report keeps the query.
- **Filters are one row:** the range, a "Filters" button that says how many are on, then each active filter as a chip ("Projects: Acme +2") whose × takes it off. The filter set itself opens from the button: a popover from 768px, a sheet below. Nothing else about filters changed: each still writes the URL, and Back undoes it.
- **Summary.** The total is `font-display` at 32 with what it is made of on its baseline (billable time, the amount for those who see amounts, the number of entries). The chart and the grouped table are one surface, a single frame: they are two readings of the same totals. A project row leads with its colour dot; each level under a row is indented 24px.
- **Detailed and Weekly** are dense: 36px rows (`<Table density="compact">`), figures right-aligned in tabular digits. From 768px the table is its own scroller, no taller than the window, with the header row pinned at its top and the totals row at its bottom (`<Table pinned>`; the rule is in the theme, with solid fills so no row shows through). The Detailed totals are the range's, whatever part of it has been loaded. On a phone the table scrolls with the page and nothing is pinned.

## Lists

Projects, clients, tags, team, invoices, expenses and every other table are one style, set once in the primitive (`packages/ui/src/components/table.tsx`), not per page:

- **One frame:** `TableFrame`, the card fill inside a single border with a 10px radius. The table scrolls sideways inside it. (The Summary's table sits in its surface's frame, and the import dialog's preview keeps its own small scroller.)
- **Header:** 12/500 in muted text, 40px tall. **Rows:** at least 40px, 12px of padding left and right, a hairline between them, no fill. Figures are right-aligned in tabular digits.
- **Filters** sit above the table in one row that wraps (`data-list-filters`): search first, then the selects.
- **A status is a word with a dot** (`components/status-dot.tsx`), never a filled badge: the primary for what is in effect (Active, Approved, Paid, Ready), a ring for what waits on someone (Pending, Sent, Invited, Preparing), muted for what is not in effect (Archived, Draft, Deactivated, Void, Expired, Revoked), the destructive red for what needs attention (Overdue, Rejected, Failed). Never amber.
- **Badges are for roles** (Owner, Admin, Manager, Member) and nothing else. A small word that is not a status ("Kiosk only", "Every year", "Time") is `QuietLabel`: muted 12px text.

## Settings

From 1024px the page is two columns: a sticky nav of its sections on the left (`components/settings/settings-nav.tsx`) and the sections on the right, each under a 16/600 heading with one line of what it governs. The section in view is marked in the nav as the sidebar marks a page: ink text and a 2px primary bar. It is the last heading scrolled past, and the last section once the page is at its end; a section picked from the nav stays the marked one until the person scrolls (one near the end never reaches the top), and the keyboard's focus moves to its heading. Below 1024px the nav is a select pinned under the top bar; it says where the page is and jumps to a section. Settings that live with their feature (time off policies, invoice settings) are links at the foot of the nav, for those who manage them. Saving is unchanged: one "Save settings" for the form; the billable rate and targets save on their own.

## Empty states

`EmptyState` (`components/empty-state.tsx`) is for a page's main list when it has nothing: a title that says what to do, one line of why, and a primary button that does it. No icon.

| Page     | Title                  | Button                                                                               |
| -------- | ---------------------- | ------------------------------------------------------------------------------------ |
| Tracker  | Track your first entry | Start timer (puts the cursor in the description; an outline button, see The tracker) |
| Projects | Create a project       | Create project                                                                       |
| Clients  | Add a client           | Add client                                                                           |
| Tags     | Create a tag           | Create tag                                                                           |
| Invoices | Create an invoice      | Create invoice                                                                       |
| Kiosks   | Add a kiosk            | Add kiosk                                                                            |
| Tasks    | Add a task             | Add first task                                                                       |
| Groups   | Create a group         | Create group                                                                         |

Someone who may not create sees the title as a statement ("No projects yet") and no button. A filter that matches nothing, and a small note inside a card or a dialog, are one line of muted text (`EmptyNote`). Copy is sentence case (see Words).

## Words

- **Sentence case everywhere:** titles, buttons, labels, menu items, the sidebar ("Time tracker").
- **A button says what it does**, with its object: "Save project", "Add entry", "Update entries", "Check file". Never a bare "Save", "Save changes" or "Submit". ("Submit for approval" stays: it names the act, and "submitted" is the period's status.)
- **A toast reuses the button's verb:** "Save project" answers "Project saved", "Archive" answers "Project archived", "Add entry" answers "Entry added".
- **An error says what happened and what to do:** "Enter a time like 9:30 or 2pm", "The export failed. Try again." When the cause is unknown: "Something went wrong on our side. Try again."
- No exclamation marks, no "Please", nothing done "successfully".

`apps/web/src/copy.test.ts` fails on an exclamation mark in words on screen, a bare "Submit", "Save" or "Save changes" on a button (on its own line, between tags, or as a string such as a ternary's or a prop's, where "Apply" and "Create" count too), "Please" and "successfully". It reads line by line, so text that wraps across lines can slip past it. It cannot judge the rest; that is for whoever writes the words.

## The floor

Checked by `apps/web/e2e/ui-floor.spec.ts`:

- **Focus:** whatever the keyboard reaches shows a 2px outline in the ring colour, 2px off the element. One rule in the theme, outside any CSS layer, so a component's utility classes cannot switch it off. It leaves out what takes focus without being a control (dialogs, menus, listboxes, `tabindex="-1"`), and a scrolling container can clip it at its edge.
- **Motion:** with "reduce motion" on, animations and transitions end at once.
- **Width:** no main page scrolls sideways at 375px; a wide table scrolls inside its own frame.

## Final checks (2026-12-04)

What was run at the end of the refresh, and how to run it again.

- **Screenshots:** `pnpm e2e:visual`, all fifteen screens at 1440 and 375 in light and dark (60 images), each one looked at. What that found and fixed: figures clipped in the timesheet's cells on a phone, the Detailed report's descriptions centred under a left-aligned header and its sort header in the wrong size, a select wider than its column in Settings, a budget caption running out of its cell on a phone, the dashboard chart shorter than the list beside it, and chart axes whose last tick landed anywhere (they are whole hours now, `components/reports/hour-ticks.ts`). What it found and left is in `BACKLOG.md`.
- **Keyboard:** `e2e/a11y.spec.ts` tabs through the tracker, the timesheet, Reports (Summary) and Settings at 1440: every control in the tab order is reached (a radio group counts once; the arrows move inside it), each one shows the focus outline, and focus comes back round to where it began, so nothing traps it. It passed with no change to the app. The floor's own test (`e2e/ui-floor.spec.ts`) checks the outline itself.
- **Contrast:** `pnpm contrast:check` passes for every token pair in both themes.
- **Axe:** `e2e/a11y.spec.ts` runs axe (`@axe-core/playwright`) on the same fifteen screens in both themes: nothing serious or critical. It first found three things, all fixed: a project's name printed in the project's own colour (the name is ink now, the colour is the dot); an unselected tab at 60% ink in the light theme; and controls whose accessible name did not contain the words on them (the workspace switcher, avatar initials, calendar blocks, timesheet total cells).
- **JavaScript on the tracker:** Next 16's build prints no per-route sizes, so `pnpm --filter @timekeep/web report:js-size` loads a route on a production server and adds up its scripts (uncompressed). The tracker was 1,139,537 bytes on `main` before this work and is 1,139,647 after: 110 bytes more, 0.01%, against a limit of 5%.

## Before and after

`pnpm e2e:visual` saves full-page screenshots of fifteen screens at 1440 and 375 wide, in light and dark, into `apps/web/e2e/visual/__screenshots__/<set>/` (`VISUAL_SET=before` or `after`; JPEG at quality 85). They are for people to compare, not a pixel test. The `before` set is the app on 2026-11-20, ahead of this refresh. `VISUAL_ONLY=tracker,timesheet` shoots some screens; `VISUAL_WEEK=2026-11-18` shows the timesheet, calendar and dashboard for that day's week, which the `after` set uses (shot on a Monday, when this week was still empty) so both sets show the same week of time.

### Tracker, a timer running

| Before                                                                                          | After                                                                                         |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ![Tracker before](../apps/web/e2e/visual/__screenshots__/before/tracker-running-1440-light.jpg) | ![Tracker after](../apps/web/e2e/visual/__screenshots__/after/tracker-running-1440-light.jpg) |

### Tracker, a timer running, dark

| Before                                                                                                                | After                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| ![Tracker, a timer running, dark before](../apps/web/e2e/visual/__screenshots__/before/tracker-running-1440-dark.jpg) | ![Tracker, a timer running, dark after](../apps/web/e2e/visual/__screenshots__/after/tracker-running-1440-dark.jpg) |

### Tracker on a phone

| Before                                                                                                 | After                                                                                                |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| ![Tracker on a phone before](../apps/web/e2e/visual/__screenshots__/before/tracker-idle-375-light.jpg) | ![Tracker on a phone after](../apps/web/e2e/visual/__screenshots__/after/tracker-idle-375-light.jpg) |

### Tracker on a phone, a timer running, dark

| Before                                                                                                                          | After                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| ![Tracker on a phone, a timer running, dark before](../apps/web/e2e/visual/__screenshots__/before/tracker-running-375-dark.jpg) | ![Tracker on a phone, a timer running, dark after](../apps/web/e2e/visual/__screenshots__/after/tracker-running-375-dark.jpg) |

### Timesheet

| Before                                                                                      | After                                                                                     |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![Timesheet before](../apps/web/e2e/visual/__screenshots__/before/timesheet-1440-light.jpg) | ![Timesheet after](../apps/web/e2e/visual/__screenshots__/after/timesheet-1440-light.jpg) |

### Timesheet, dark

| Before                                                                                           | After                                                                                          |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| ![Timesheet, dark before](../apps/web/e2e/visual/__screenshots__/before/timesheet-1440-dark.jpg) | ![Timesheet, dark after](../apps/web/e2e/visual/__screenshots__/after/timesheet-1440-dark.jpg) |

### Timesheet on a phone

| Before                                                                                                | After                                                                                               |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| ![Timesheet on a phone before](../apps/web/e2e/visual/__screenshots__/before/timesheet-375-light.jpg) | ![Timesheet on a phone after](../apps/web/e2e/visual/__screenshots__/after/timesheet-375-light.jpg) |

### Timesheet on a phone, dark

| Before                                                                                                     | After                                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![Timesheet on a phone, dark before](../apps/web/e2e/visual/__screenshots__/before/timesheet-375-dark.jpg) | ![Timesheet on a phone, dark after](../apps/web/e2e/visual/__screenshots__/after/timesheet-375-dark.jpg) |

### Calendar

| Before                                                                                         | After                                                                                        |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![Calendar before](../apps/web/e2e/visual/__screenshots__/before/calendar-week-1440-light.jpg) | ![Calendar after](../apps/web/e2e/visual/__screenshots__/after/calendar-week-1440-light.jpg) |

### Calendar, dark

| Before                                                                                              | After                                                                                             |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ![Calendar, dark before](../apps/web/e2e/visual/__screenshots__/before/calendar-week-1440-dark.jpg) | ![Calendar, dark after](../apps/web/e2e/visual/__screenshots__/after/calendar-week-1440-dark.jpg) |

### Calendar on a phone

| Before                                                                                                   | After                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ![Calendar on a phone before](../apps/web/e2e/visual/__screenshots__/before/calendar-week-375-light.jpg) | ![Calendar on a phone after](../apps/web/e2e/visual/__screenshots__/after/calendar-week-375-light.jpg) |

### Calendar on a phone, dark

| Before                                                                                                        | After                                                                                                       |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![Calendar on a phone, dark before](../apps/web/e2e/visual/__screenshots__/before/calendar-week-375-dark.jpg) | ![Calendar on a phone, dark after](../apps/web/e2e/visual/__screenshots__/after/calendar-week-375-dark.jpg) |

### Dashboard

| Before                                                                                         | After                                                                                        |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![Dashboard before](../apps/web/e2e/visual/__screenshots__/before/dashboard-me-1440-light.jpg) | ![Dashboard after](../apps/web/e2e/visual/__screenshots__/after/dashboard-me-1440-light.jpg) |

### Reports, Summary

| Before                                                                                          | After                                                                                         |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| ![Summary before](../apps/web/e2e/visual/__screenshots__/before/reports-summary-1440-light.jpg) | ![Summary after](../apps/web/e2e/visual/__screenshots__/after/reports-summary-1440-light.jpg) |

### Projects

| Before                                                                                    | After                                                                                   |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| ![Projects before](../apps/web/e2e/visual/__screenshots__/before/projects-1440-light.jpg) | ![Projects after](../apps/web/e2e/visual/__screenshots__/after/projects-1440-light.jpg) |

### Settings, on a phone in dark

| Before                                                                                  | After                                                                                 |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ![Settings before](../apps/web/e2e/visual/__screenshots__/before/settings-375-dark.jpg) | ![Settings after](../apps/web/e2e/visual/__screenshots__/after/settings-375-dark.jpg) |

### Dashboard, Team

| Before | After |
| --- | --- |
| ![Dashboard team before](../apps/web/e2e/visual/__screenshots__/before/dashboard-team-1440-dark.jpg) | ![Dashboard team after](../apps/web/e2e/visual/__screenshots__/after/dashboard-team-1440-dark.jpg) |

### Reports, Summary, dark

| Before | After |
| --- | --- |
| ![Summary dark before](../apps/web/e2e/visual/__screenshots__/before/reports-summary-1440-dark.jpg) | ![Summary dark after](../apps/web/e2e/visual/__screenshots__/after/reports-summary-1440-dark.jpg) |

### Reports, Summary, on a phone

| Before | After |
| --- | --- |
| ![Summary phone before](../apps/web/e2e/visual/__screenshots__/before/reports-summary-375-light.jpg) | ![Summary phone after](../apps/web/e2e/visual/__screenshots__/after/reports-summary-375-light.jpg) |

### Reports, Detailed

| Before | After |
| --- | --- |
| ![Detailed before](../apps/web/e2e/visual/__screenshots__/before/reports-detailed-1440-light.jpg) | ![Detailed after](../apps/web/e2e/visual/__screenshots__/after/reports-detailed-1440-light.jpg) |

### Team

| Before | After |
| --- | --- |
| ![Team before](../apps/web/e2e/visual/__screenshots__/before/team-1440-light.jpg) | ![Team after](../apps/web/e2e/visual/__screenshots__/after/team-1440-light.jpg) |

### Invoices, dark

| Before | After |
| --- | --- |
| ![Invoices before](../apps/web/e2e/visual/__screenshots__/before/invoices-1440-dark.jpg) | ![Invoices after](../apps/web/e2e/visual/__screenshots__/after/invoices-1440-dark.jpg) |

### Settings

| Before | After |
| --- | --- |
| ![Settings wide before](../apps/web/e2e/visual/__screenshots__/before/settings-1440-light.jpg) | ![Settings wide after](../apps/web/e2e/visual/__screenshots__/after/settings-1440-light.jpg) |
