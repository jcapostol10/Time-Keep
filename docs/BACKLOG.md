# Backlog

Known gaps and deferred fixes that are not part of a phase checklist. When an item is fixed, move it to **Done** with the date and the commit. Add new deferred findings here as they come up (code-review minors, things a test run exposed, setup left for later).

The cleanup of 2026-11-17 (`docs/superpowers/specs/2026-11-17-backlog-cleanup-design.md`) gave every open entry an outcome. Each entry below is tagged with the branch that fixes it (**b1**–**b5**). Feature ideas moved to **Later**, and entries settled by a ruling moved to **Done**.

## Needs the owner

- [ ] **Production email:** verify a sending domain in Resend and set `MAIL_FROM` to an address on it (Vercel → Production env, then redeploy). Until then, production can only email the Resend account owner, so sign-up verification, password reset and invites fail for everyone else. On our side (2026-10-22): production refuses to boot with a placeholder sender, a failed send tells the person what happened instead of a bare 500, and Profile settings has "Send me a test email" to check the sender. Resend verifies only a domain you own, so this waits for the custom domain.
- [ ] **Production is behind Vercel Authentication.** Deployment protection covers every deployment, production included, so anyone not signed in to the Vercel team gets a Vercel login page instead of TimeKeep. Before real customers use it, add a custom domain outside protection (or switch protection to previews only). Until then, a Vercel shareable link (`?_vercel_share=…`, from the deployment's Share button) lets a named person in; they open it first in each browser, and report share links, invoice links and kiosk URLs still stop at the Vercel login for everyone else. The e2e workflow only targets previews, so it is unaffected.
- [ ] **Check for clients whose currency was set before Phase 6a.** The client dialog has offered Currency since Phase 3 with no effect; from 6a it is what the client's projects are billed in. New time on such a client's projects is unrated until the project has a rate in the client's currency. Run privately (through the Supabase plugin or the SQL editor, never in a public Actions log), leaving out the demo and e2e tenants: `select w.slug, c.name, c.currency, ws.currency as workspace_currency from client c join workspace w on w.id = c.workspace_id join workspace_settings ws on ws.workspace_id = c.workspace_id where c.currency is not null and c.currency <> ws.currency and exists (select 1 from membership m join "user" u on u.id = m.user_id where m.workspace_id = c.workspace_id and u.email not like '%@e2e.test' and u.email not like '%@demo.test' and u.email not like '%@kiosk.invalid');` and, for each row that was not meant, set the client back to the workspace currency.
- [ ] **Review the Phase 6 decisions.** The design (`docs/superpowers/specs/2026-11-05-phase-6-design.md`) was written without an interview; its 28 decisions and the 6a rulings in `docs/PROGRESS.md` are the builder's. The two that shape 6a: no currency conversion anywhere, and a rate applies only in its own currency.
- [ ] **Review the Phase 7 decisions.** The design (`docs/superpowers/specs/2026-11-11-phase-7-design.md`) was written without an interview; its 22 decisions and the 7a rulings in `docs/PROGRESS.md` are the builder's. The ones that shape 7a: a published assignment is never edited in place (drafts replace it at Publish), members see only their own published plan, and approved time off lowers capacity rather than removing an assignment's day.
- [ ] **Review the cleanup rulings** (`docs/superpowers/specs/2026-11-17-backlog-cleanup-design.md`, 17 rulings, and its Later list).

## App

### b1 — tracker, timesheet, calendar, catalog, auth, CI



- [ ] **b1 review minors** (final review, 2026-11-17):
  - Add row does nothing when localStorage throws (blocked site data); fall back to component state for the visit.
  - `copyWeek` collapses two identical source entries into one, and reads the target week outside its transaction and the person's lock, so two tabs copying at once can still duplicate.
  - Back after a filter change gives a URL without `sort=` while the Detailed view keeps its sort until a reload.
  - A member's report filters still come from the picker: archived projects with their old entries are missing, and a client whose only visible projects are archived is still listed.

### b2 — approvals, time off, attendance, targets, kiosks, the daily cron


### b2 review minors (final review, 2026-11-17)

- [ ] `reviewRequests` does not take the owners' person locks, so an owner or admin starting a timer with a note in a PENDING period while another admin approves it can still leave a running timer in an approved period; take the locks, sorted, before the rows.
- [ ] `addAdjustment` takes no person lock (the comment in `reviewTimeOff` says it does), so a concurrent negative adjustment can slip past the approval balance re-check; the re-check also reads `new Date()` instead of an injectable `now`.
- [ ] Changing the period type and the timezone in one save skips the R7 confirmation (`moved` picks the first changed field), and a period type change alone with approved periods gives no notice.
- [ ] A kiosk default tag archived after save: the Select shows blank, every save is refused until it is changed, and nothing on the Kiosks list says clock in now fails; show the archived tag marked and flag archived defaults.
- [ ] `deleteProject` takes one advisory lock per distinct owner (soft-deleted entries included); a project with thousands of contributors could exhaust the lock table. Use a per-workspace approval lock or cap it.
- [ ] `blankOldBodies` updates every old row in one statement and seq-scans `email_outbox` hourly; batch it and/or add a partial index.
- [ ] `restoreEntriesAction` is still one transaction per owner: a multi-owner restore cancelled at the note prompt for one owner leaves the others restored.
- [ ] `lockedDays` judges a day at 09:00 in the viewer's zone; for a viewer far from the workspace's zone a cell can show read-only when writable, or the reverse (the server still decides).
- [ ] The approval balance re-check counts other pending requests, and its message does not say they are the cause.
- [ ] `removeMember` leaves the person's PENDING time-off and approval requests reviewable (and approving the time off then skips the balance re-check); withdraw them on removal.
- [ ] Small plan deviations: the R8 copy, no `reports.spec.ts` e2e for read-only Detailed rows (an integration test stands in), the timezone e2e lives in `approvals.spec.ts`, `kiosk-extra.spec.ts` waits with `waitForTimeout(1_100)`, and `approvals.spec.ts` adds `86_400_000` to an instant.

### b3 follow-ups (found while fixing, 2026-11-18)

- [ ] **A workspace currency change relabels inside the settings request**, holding the settings row: 32 s for 1,000,000 entries on the local perf tenant (`report:perf`, budget 60 s). Fine for today's workspaces; a large one would block submits for that long. Batch it like the rate job.
- [ ] The receipts purge and `deleteProject` delete objects one by one; an object that cannot be deleted from a deleted project's purged expenses is logged and left in the bucket (no row names it any more).
- [ ] A recurring template's catch-up is one cycle (31 days monthly, 7 weekly), bounded below by its start date only: a monthly template paused and switched on again within a month still bills the period it skipped. Record when a template was last activated if anyone is surprised.
- [ ] The receipts zip counts a receipt as a row before knowing its object exists only in the manifest; the job's row count is the files actually written, read after the upload.
- [ ] The note under mixed-currency Profit rows ("Amount less Cost is not Profit") has no test.

### b3 review minors (final review, 2026-11-18)

- [ ] The static currency list leaves out codes the runtime's Intl still accepted (HRK, SLL, ZWL, CUC and other retired ones). A workspace or client stored with one cannot save its settings until it picks a current currency. Check production with the Phase 6 data query (`select distinct currency from workspace_settings union select distinct currency from client`).
- [ ] The Weekly report still drops a zero in another currency (`reports.ts`, the weekly rows) while the Summary keeps it, so their exports can differ by a column; and a group with unrated time in both the workspace currency and another shows only the other currency's zero (`amountLines`).
- [ ] `ClientDTO.hasInvoices` reaches whoever may open the Clients page, including managers or members when "who can create" is opened to them; only `invoice.manage` otherwise learns that a client has invoices.
- [ ] `createInvoice` reads the client's currency outside `currencyLock`, so it can race a client's currency change; `deleteProject` reads the project's client before taking `clientLock` and re-rates without `currencyLock`.
- [ ] `purgeDeletedReceipts` can race an Undo landing between its object delete and its row update, and has no ordering: over 1,000 rows that fail for good would block later ones.
- [ ] A thumbnail upload that fails leaves the receipt's file object without a row (the cleanup starts after both uploads); a failed receipt removal toasts its error and then "Expense saved".
- [ ] `hasBillableRate` picks each target's latest row and then checks the currency, while `rateEntriesSql` filters by currency first: they differ only when one target holds rows in two currencies.
- [ ] Untested: `setRate` passing its kind to the job (only `requestRateRecalc` is tested with kinds), `uploadExportStream` itself (part sizes, abort), and the zip's size limits (65,000 files or 4 GB, where it now fails instead of writing a corrupt archive).

### UI insight review minors (screenshot review, 2026-12-04)

- [ ] The Detailed report with every column on is wider than a 1440px window: Duration, Amount, Cost and Profit (and their totals) need a sideways scroll inside the frame. Narrower time and date controls, or a default that hides Client, would fit it.
- [ ] Project colour dots on the Summary and the dashboard are looked up in the picker and filter options, which list live projects only: an archived project gets the neutral dot, and the public share page has no dots at all. A `color` on the report's project groups (and an id on the dashboard's top project, so its budget bar is matched by id, not by name: two projects of one name under different clients can swap it) would fix all three.
- [ ] Tracker rows on a phone: a group row leaves an empty band under its times, "Break" sits on a line of its own, and the times, date and duration share no edge. The running timer bar's icons are tight at 375px and the workspace name collapses to two letters beside the chip.
- [ ] On a phone the Settings "Task visibility" select and "Budget alert thresholds" input stop short of the other fields' right edge; Invoices' two filters wrap unevenly; the Summary's second "Group by" select wraps alone.
- [ ] The project page's tab strip is cut at 375px ("Budget" half shown, "Rates" off screen) with no hint that it scrolls, and its Tasks tab shows two filled buttons for adding a task when the list is empty.
- [ ] List rows are 40px at least but not all the same: a row with an icon button is 45 to 49px. A 32px icon button in tables would make them equal.
- [ ] A disabled primary button in the dark theme ("Save settings" before a change) is dim on dim.
- [ ] The tracker's group row sits 2px left of the entry rows' project column and its billable mark has no tinted square.
- [ ] API 400 texts for malformed requests ("Invalid cursor.", "Invalid export") do not say how to fix the request; nobody using the app sees them.
- [ ] `hour-ticks.ts` was written with its test, not after a failing one.
- [ ] Taking a filter chip off drops the keyboard's focus to the page; it should go to the next chip or the Filters button.
- [ ] `lists-ui.spec.ts` and `a11y.spec.ts` read the demo tenant as its owner for layout checks (read-only), so they depend on the seed keeping invoices, expenses and "Olivia Owner"; and "pinned" is asserted as computed `position: sticky`, not by scrolling a long table.
- [ ] Not checked outside Chromium or by hand: the pinned header and totals row in WebKit and Firefox and on a short wide window; the filters popover on a short desktop window (ten stacked controls); the Audit control inside it (`justify-between`).
- [ ] The dashboard reads "today" during render (`dashboard-view.tsx`), unlike the Weekly view's `useSyncExternalStore`; the label is a day late across midnight until the next refetch.

### Tracking UI review minors (final review, 2026-11-23)

- [ ] The day ribbon's summary counts the part of an entry inside the day, the day total beside it counts whole entries by start day: for an entry crossing midnight the two differ. A day that ends at midnight reads "between 22:00 and 00:00", and a day of only zero-length entries says "No entries".
- [ ] The timesheet's frame is its own vertical scroller (`max-h-[calc(100svh-9rem)]`): with the page head above it, reaching the Total row can need both the page's scroll and the frame's, most of all on a phone. Measure the real offset or drop the limit under `md`.
- [ ] On a phone the sticky top bar and timer bar hold about 160px; in landscape that is near half the screen, and keyboard focus can land under the bar (no `scroll-margin-top` on rows).
- [ ] `DayTotal` and `BlockTotal` add the viewer's running seconds to another person's totals (`useRunningContribution`, on `main` before this branch); the ribbon no longer draws the timer there, the totals still count it.
- [ ] The ribbon's day tooltip is a Radix Tooltip around per-block Tooltips: entering directly on a block arms both timers. Not seen failing; a plain focus-driven popover for the day list would remove the question.
- [ ] Not checked: the sticky timesheet header in WebKit (`border-collapse` inside `overflow-auto`), the 375px timer bar with Break enabled plus tags and a long project, and whether `bg-primary/5` reads as a tint on today's timesheet column in the dark theme.
- [ ] A project colour that is dark (the seed's "Euro launch" slate) makes a faint dot on the dark theme (the name itself is ink since 2026-12-04); colours are data, so this needs a lightness floor or a ring on the dot, not a palette change.
- [ ] Entry rows wrap onto two lines between 768px and 1400px; fixed columns there need a narrower date control.

### UI foundation review minors (final review, 2026-11-21)

- [ ] `e2e/visual/snapshots.spec.ts` leaves soft-deleted "Visual snapshot timer" rows in the demo workspace and does not refuse a non-local base URL.
- [ ] The guard regexes have gaps: `ui-scale.test.ts` reads `.tsx` only (a class built in a `.ts` helper passes) and misses `text-[0.7rem]`-style sizes written with `em`.
- [ ] The kiosk's `text-2xl` is now 28px; its PIN pad keys are `h-8`. Check the pad on a small tablet.
- [ ] Line height 1.5 on `text-xs`/`text-sm` makes the timesheet and schedule grids a little taller than before; decide whether dense grids get a tighter line.
- [ ] Left-overs of the focus and shadow clean-up in `packages/ui`: an empty class string in `input.tsx`, and `aria-invalid:ring-*` classes that no longer do anything.
- [ ] The focus outline is clipped at the edge of scrolling containers (table frames, the sidebar).
- [ ] `TimerChip`'s `aria-label` changes every second; a screen reader on the link hears a new name each time. Use a static label and `aria-describedby`, or a `timer` role.
- [ ] The top bar's phone padding is `px-3`, the content's `px-4`: the two left edges are 4px apart under 768px.
- [ ] The tooltip keeps a 6px radius while other floating layers use 10px.
- [ ] `docs/E2E_COVERAGE.md`: the empty-state lines for Tracker and Projects sit under "Shell"; move them to their own sections.
- [ ] `e2e/ui-floor.spec.ts` adds 14 page loads to the preview lane; move it to `@nightly` if the lane nears its 10-minute budget.
- [ ] The Team activity table is clipped, not scrolled, at 375px.
- [ ] The project colour palette (`packages/core/src/colors.ts`) contains an amber (`#d97706`); as stored data it stays, but a project in that colour sits near the live colour. Consider replacing it in the palette for new projects.
- [ ] The dashboard's Me tab is a grid of seven bordered stat cards; the owner decides whether it is restyled with the timer work.

### b4 — schedule and forecast

- [ ] **b4** **Phase 7a deferred:** split only by right-click on the team grid (add Split to the bar menu); the Calendar band shows the viewer's own plan only, never the person shown by add-for-others; a removed or deactivated member's assignments stay in the table with no row on the grid; the Team tab has no group or project filters yet, and Previous / Next do not prefetch the adjacent range.
- [ ] **b4** **Phase 7b deferred:** `schedule.spec.ts` › "a draft is hidden from the member until Publish…" missed the publish email once in the 15 s wait (2026-11-11), not reproduced since; add diagnostics that print the outbox row's `status`, `attempts` and `last_error` when it recurs.
- [ ] **b4** **Phase 7b review minors** (final review, 2026-11-11):
  - The forecast's tracked side counts the whole period, so a manual entry dated after today is counted with the plan for that day too (and "Reached on" can be a future date).
  - The Assignments PDF header lists the shared query's task, tag, billable and description filters, which the report ignores, and omits groups.
  - The Assignments XLSX writes durations (with U+2212) and the percent as text.
  - The tracked window is a day either side of the viewer's range: widen to two days.
  - The Budget tab scans the project's entries three times per load; the forecast could reuse the chart's daily rows.
  - The chart's caption does not mention the scheduled projection; the totals row's Variance % is not coloured.
  - A removed member's rows keep their name rather than "(former member)".
- [ ] **b4** **Phase 7a review minors** (final review, 2026-11-11):
  - Writers do not take the `schedule:` lock and `draftsInScope` does not lock its rows: a draft edited out of the publisher's scope mid-publish is still applied, and an edit racing a publish can deadlock.
  - `draftCount` counts drafts that Publish skips (an out-of-scope original).
  - Splitting a tiny total can store a `0:00 total` part, and a first part with no working day fails with zod's default text.
  - The publish bar's "Published …" time uses the browser's locale and zone, not the viewer's preference.
  - A `projectIds` filter naming a private project confirms it has assignments (grey rows); intersect the filter with visible projects.
  - `copyAssignment` checks only the destination, so a copy by a published id can duplicate another planner's out-of-scope draft.
  - Saving an unchanged published assignment makes an identical draft.
  - Drags have no `pointercancel` / Escape handling, and every pointer move re-renders the grid even when the column did not change.
  - The grid has no arrow-key navigation, bars sit outside gridcells, the resize handles are keyboard tab stops that do nothing, and the project rows' "Expand" buttons share one label.
  - The schedule read's perf test asserts 2 s where the design said 500 ms (measured 138 ms).

## E2E suite

- [ ] **b5** `others.spec.ts` "the timer bar stays the viewer's own" is a weak test: rewrite it so a real break fails it, or delete it and its coverage line (ruling 15).
- [ ] **b5** Local `pnpm e2e` runs against the dev server, where three workers occasionally close an open picker mid-test; make it build and start a production server (ruling 16).
- [ ] **b5** Backfill the rest of `docs/E2E_COVERAGE.md`, in this order: entry list (week paging, inline time/date edits, bulk delete), timer settings with `page.clock` (idle, Pomodoro, reminders), Phase 0 gaps, 375px layouts.
- [ ] **b5** Re-prove the 26 coverage ticks carried over from Phases 0–1: break each guarded behaviour once and watch its test fail.
- [ ] **b5** `projects.spec.ts` "filter, search and sort the projects list" was flaky once (2026-11-11), and `settings.spec.ts` "a required project blocks Stop until it is picked" once (2026-10-29); add diagnostics that print the cause if either recurs (ruling 15).

## Coverage check (`apps/web/scripts/coverage-check.ts`)

Nothing open.

## Docs

Nothing open.

## Later

Moved here by the cleanup of 2026-11-17. A Phase 8 or 9 entry is picked up by that phase's design; "not planned" means the PRD excludes it or nobody has asked.

**Phase 8 (platform, ops)**

- Export jobs (`runExportJob`), the rate recalculation (`runRateRecalcJob`, 76 s for 1M entries), the CSV import's commit and the user import's invitations run in the web function today (`after()` or the request, within the 300 s budget). Move them onto pg-boss once a worker host exists; `apps/worker` cannot import the web app's `server-only` storage and mail modules, so they need a shared package first.
- The rate recalculation re-rates every entry from its date, even when the changed rate can only affect some; narrow the job to the changed level's target.
- Credit notes (a void is the only undo of a sent invoice), per-line taxes, online invoice payment.
- Scale: budget alert recipients are read without pagination; target rules evaluate every active member with one query per window. Batch the reads and the outbox inserts at thousands of projects or hundreds of members.

**Phase 9 (apps)**

- Touch and keyboard drags on the schedule grid, and drags on the project schedule's bars.

**Not planned**

- QuickBooks or Xero sync (`server/invoices/sync.ts` stays an empty registry); a locale for the public invoice page (the PRD excludes localisation).
- Estimates that add up from tasks, "billable time only" time estimates, cost-based budgets; re-firing a threshold after a raised estimate.
- A "round the total" rounding setting (rounding stays per entry).
- Repeat-series exceptions (one occurrence moved or deleted) and splitting a series.
- What-if forecasts over drafts; a chart, share link or export job for the Assignments report (its export streams, and a very large range answers 413).
- An email or digest when a group gains tasks.
- Inline editing of tags and dates in the Detailed report.
- Share links and drill-downs on the Attendance tab.
- A windowed column axis for a quarter zoom on the schedule.
- An invoice import that splits an entry across ranges or invoices.

## Done

- [x] Cost-only and billable-only recalculation, done 2026-11-18 (backlog cleanup b3, migration 0023): `rate_recalc_job.kinds`; a job re-rates only the snapshots its request asked for, and a request folded into a waiting or failed job unions its kinds with theirs.
- [x] The full ISO 4217 list, done 2026-11-18 (backlog cleanup b3): one static `CURRENCIES` list in core (157 codes with names; `isCurrencyCode` no longer asks the runtime's Intl), offered through a searchable picker in the client dialog and the workspace settings.
- [x] Phase 6a review minors, done 2026-11-18 (backlog cleanup b3): currency decisions are read inside the transaction under `currencyLock` (clients, projects, rates, the settings save, which relabels from the locked row's currency); the client dialog no longer says its projects are not affected; the Summary keeps Cost and Profit at every width; a row billed only in another currency with nothing rated reads zero in that currency and keeps its export column; the Status tab uses core `hasProfit`, shows the cost notes and tells whoever sees amounts when the project has no rate in its currency; the mixed-currency note says Amount less Cost is not Profit; `deleteProject` across currencies is tested; a relabel is measured by `report:perf` (see the follow-up above).
- [x] Phase 6b review minors, done 2026-11-18 (backlog cleanup b3): the alert dedupe reads only this run's kinds; the thresholds field shows the saved value and refuses text in plain words; the Budget chart ends on the bar's number (later days fold into today) and keeps week ends past 62 days; `getProjectBudget` takes the settings the page holds; `hasRates` resolves the latest row per target and counts only people on the project; exports and the Profit tab skip the progress read; the perf seed has two estimated projects. "No advisory lock around `evaluateBudgets`" closed by ruling R-A: the daily claim in `daily_job_run` lets one run in.
- [x] Phase 6c review minors, done 2026-11-18 (backlog cleanup b3): `expenseScope` and the create action ask for `expense.write`; a unit category cannot lose its unit or price; a template project takes no expense; receipts get a key per upload (`receipts/<ws>/<expense>.<uuid>`, beside the old key and never under it), uploaded outside the transaction after a dry run of the guard; a receipt link is one narrow read; the guard's rules are read once; the period page compares expenses too; the dialog saves before it touches the receipt and asks for a note once; a "without project" filter is ignored on the Expenses tab; `parseQuantity(".5")`; fflate pinned; `createExpense` checks inside its transaction; one missing receipt no longer fails the zip; the manager's Profit tab with expenses is tested.
- [x] Phase 6c, expenses, done 2026-11-18 (backlog cleanup b3): the unsubmitted reminder and the Unsubmitted tab count a period that holds only expenses; receipts of expenses deleted over 30 days ago are purged by the cron, and a deleted project's purged expenses lose their objects; the receipts zip streams into a multipart upload; `createImageBitmap` is asked for the image's orientation (ruling R-D: no fixture test); the expense dialog offers the projects of the person the expense is for.
- [x] Phase 6d, invoicing, done 2026-11-18 (backlog cleanup b3): a recurring template catches up one cycle, 31 days for a monthly one (ruling 13) and 7 for a weekly one; captured mail keeps each attachment's name, type and size, so the PDF attachment is checked on previews; a client with invoices shows its currency locked with the reason; the invoice dialogs read today when they open.
- [x] Phase 6d review minors, done 2026-11-18 (backlog cleanup b3): the "sent" date is the workspace's (ruling R-E); a line's amount, an invoice's total and the next number are bounded with messages; an invoice email the outbox gives up on tells the owners and admins once; a public download leaves `updated_at` alone; Chromium prints before the send transaction and an invoice edited meanwhile is refused; notes freeze when the invoice is sent (ruling R-F); `deleteProject` takes the client's invoice lock.
- [x] Auth and invitation emails in the request, closed by ruling 2026-11-17 (backlog cleanup b2, R1): they stay in the request. Through the outbox they would retry after their links expire (magic link 15 minutes, verification and reset an hour; retries at 30 and 120 minutes), store live tokens in plain HTML, and lose the per-address "failed" the invites and the user import show; Better Auth already logs and swallows a verification or reset send failure.
- [x] A web-level test with the viewer's zone unlike the workspace's, done 2026-11-17 (backlog cleanup b2): e2e "a member in another time zone submits the workspace's week" (half a day apart) passes; its coverage line stays unticked, since no single break of the period code models the viewer's zone.
- [x] Timezone change with approved periods, done 2026-11-17 (backlog cleanup b2, rulings 5 and R7): still allowed, after the settings page says how many approved periods move and asks (`confirmTimezoneChange`); a week start change asks the same.
- [x] Phase 5b review minors, done 2026-11-17 (backlog cleanup b2): target reminders skip days before the person joined and read only this run's outbox kinds (see the hourly cron); an HOURS request over days with no working day is refused; saving a holiday clears Estimated; members get holidays without their people and groups; the Attendance tab (page, route, export) needs the Reports page too; the time-off group lookups are scoped by workspace; `requestTimeOff` asks for approvers on its transaction; Attendance and the target job read two days either side; the preview answers an unavailable policy in words; approval re-checks the balance under the people's locks (R6).
- [x] Unassigned policies in the request dialog, done 2026-11-17 (backlog cleanup b2, ruling R8): assignment stays the rule; the dialog says to ask an admin when no policy applies, and the preview answers a policy no longer available in words.
- [x] Unsubmitted tab for project managers, done 2026-11-17 (backlog cleanup b2): a project manager sees the people whose closed period is all on their projects (each period checked with its projects, as a submitted request would be).
- [x] Locked time read-only everywhere, done 2026-11-17 (backlog cleanup b2): an empty timesheet cell on a day closed by the lock date or a submitted period is read-only (`lockedDays`, `/api/w/[slug]/time-entries/locked-days`, ruling R9); a locked row's menu disables Duplicate, Split and Delete and says why (an invoiced entry keeps Duplicate); Detailed report rows of locked time are read-only for members and managers, with the reason (`lockedReasonsForOwners`).
- [x] The note prompt, done 2026-11-17 (backlog cleanup b2): a second write that needs a note waits for the open prompt instead of cancelling it (`createNoteQueue`); Undo after a delete reuses the delete's note; a delete across several people is one transaction (`deleteEntriesOfOwners`), so a cancelled note deletes nothing.
- [x] Phase 5a review minors (part), done 2026-11-17 (backlog cleanup b2): `approversFor` runs on the caller's transaction (submit and time-off requests); a bulk edit reads the write rules once; approving a period with a timer running in it is refused (R5); the approval-settings check runs under the settings row's lock, and a submit re-reads the settings `FOR SHARE` inside its transaction; `deleteProject` takes its people's locks first; the reminder catches up within three days and email bodies are blanked after 30 days (see the hourly cron); `lock.manage` and core `transition()` are gone; decision emails link to the period (approved) or its timesheet week (rejected, reopened); the Approvals table shows billable time; an import into submitted periods logs one ADMIN_EDIT per period with the count. Ruling: `assertWritable`'s separate `workspace_settings` read next to `rulesOf`'s stays (one primary-key read per write; folding them would thread rules through every writer for no measured gain).
- [x] Hourly daily jobs, done 2026-11-17 (backlog cleanup b2, ruling 9): Vercel Cron runs every hour; each workspace's day runs once, from 07:00 in its timezone, claimed in `daily_job_run` (a second delivery does nothing; an unfinished claim is retaken after two hours). The unsubmitted reminder catches up within three days of a period's end (R3), target reminders skip days before the person joined and read only this run's kinds, and settled email bodies are blanked after 30 days with their rows kept as dedupe keys (R4).
- [x] Phase 5c review minors, done 2026-11-17 (backlog cleanup b2): the QR path counts only "not allowed here" as a failed code; the kiosk's 30-failure pause counts failed PINs only, so unknown QR codes cannot pause it; a clock-in photo's row is written before the upload and taken back if the upload fails; share links never carry the photo flag (`Viewer.shared`); removing a member clears their kiosk, policy, holiday and target assignments; the device URL's Copy says when it cannot copy; the timeout field says what it accepts; the session timeout waits while a punch is in flight; `credentialStatuses` no longer returns `pinSetAt`.
- [x] Kiosk default tag, done 2026-11-17 (backlog cleanup b2): `kiosk.tag_id` (0022), a Default tag select in the kiosk dialog, every punch carries it, and an archived or foreign tag is refused at save; the dialog warns about a required tag only without a default tag.
- [x] Dropped `task_assignee` and `workspace_settings.task_creators`, done 2026-11-17 (backlog cleanup b2, migration 0021): the contract half, after branch 1's code (which no longer reads or writes them) reached production.
- [x] PDF tests in CI, done 2026-11-17 (backlog cleanup b1): the CI job installs Playwright's Chromium and lifts Ubuntu 24.04's user-namespace restriction, so `report-pdf.test.ts` and `invoices/pdf.test.ts` print PDFs in CI (run 44080024987: both passed, not skipped).
- [x] Detailed sort in the URL, done 2026-11-17 (backlog cleanup b1): `sort` and `dir` sit beside the report query (unknown values read as start, descending), survive a reload and a filter change, and stay out of share links.
- [x] Timesheet rows added by hand, done 2026-11-17 (backlog cleanup b1): kept in local storage per workspace, person shown and week; a row on a project no longer offered is dropped.
- [x] Calendar's first day, done 2026-11-17 (backlog cleanup b1): the calendar reads entries from a day before the week, so one begun the evening before is drawn on the first day.
- [x] Calendar keyboard, done 2026-11-17 (backlog cleanup b1): Enter and Space on a focused block open the editor.
- [x] Optimistic calendar and timesheet writes, done 2026-11-17 (backlog cleanup b1): moves, resizes, cell edits and deletes patch the person's loaded ranges before the write and go back if it is refused, cancelled at the note prompt, or fails to send; a created entry goes into the range when it lands.
- [x] The three-workers note, done 2026-11-17 (backlog cleanup b1): it lives in CLAUDE.md's e2e bullets (a spec that writes to the demo tenant must be checked against the read-mostly demo specs).
- [x] `ci.yml`'s skipped pull_request job, done 2026-11-17 (backlog cleanup b1): the note lives in CLAUDE.md's Deployment section (require the push run's check if branch protection is added).
- [x] Tasks by group follow-ups, done 2026-11-17 (backlog cleanup b1): the report filters keep a project whose tasks are all hidden from the member (rule 8 is about tracking, not reading); a project that turns private gives its tasks' groups access in the same transaction (`grantTaskGroupsAccess`, rule 9); the CSV import lets a manager who may create projects add tasks to the projects that same import creates, for that request only (`withManagedProject`). Ruling (final review): creating a project does not make a manager its manager, because that would widen their own reach (other people's amounts and member rates, schedules, approvals) beyond what an owner granted.
- [x] Client filters, done 2026-11-17 (backlog cleanup b1): `listFilterClients` gives the projects toolbar and every report's filters the live clients of projects the viewer can see (owners and admins every live client); the create and edit dialogs keep the full list.
- [x] Flaky reassign test, done 2026-11-17 (backlog cleanup b1): the test stamps the entry an hour back before the reassign, so a database clock that steps back a little between transactions cannot fail it; it still fails if the reassign leaves `updated_at` alone.
- [x] One render per revalidating action, done 2026-11-17 (backlog cleanup b1): the client no longer calls `router.refresh()` after the 30 actions that already revalidate (the action's response re-renders the page). Kept where the action does not revalidate: the project and tag dialogs (their actions also serve the pickers' inline create, which must not re-render the tracker), targets, periods, share-link revoke, the project access tab's failure path and the once-a-session timezone detector. `rowAction` keeps its retry: tracker rows and expense categories need it too.
- [x] Timesheet arrows, done 2026-11-17 (backlog cleanup b1): Left and Right leave a cell only at the text's edge or with the whole value selected (`movesHorizontally`), so the caret moves within "1:30".
- [x] Copy last week, done 2026-11-17 (backlog cleanup b1): an entry already in the target week with the same times and details is not copied again, an entry whose details can no longer take time is skipped with its reason (the toast names the first), and a break stays a break (it was copied as work). A period refusal still fails the whole copy.
- [x] Sign-up error codes, done 2026-11-17 (backlog cleanup b1): `signUpErrorField` puts Better Auth's `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (and `INVALID_EMAIL`) on the email field. A duplicate still gets the generic success while email verification is on.
- [x] Closed by ruling in the backlog cleanup, 2026-11-17 (`docs/superpowers/specs/2026-11-17-backlog-cleanup-design.md`):
  - "Should cost follow the report rounding rule?" Yes (ruling 1): profit is amount less cost over the same hours.
  - "With approvals on, approved time can never be costed after the fact." Kept (ruling 2): approval freezes the period, money included.
  - "New entries only" from today's midnight by the entry's date. Kept (ruling 3).
  - A second rate change on the same date replaces that date's row. Kept (ruling 4).
  - A time-off request is not recounted after a holiday or capacity change. Kept (ruling 6): the amount is what the approver saw.
  - `stopTimer` with an explicit end ungated under force timer. Accepted (ruling 7).
  - The unused `export_report` value `project-status`. Kept (ruling 10): removing a Postgres enum value means recreating the type.
  - The recalculation's batch `UPDATE` leaves `updated_at` alone. Kept (ruling 11): nothing reads amounts from the entry DTO.
  - A voided invoice keeps its number and its PDF; invoice PDFs are never purged. By design (ruling 12): an invoice is a business record.
  - "Watch the one-year Summary's time" (650 ms after 6a) and "the one-year Summary takes about 760 ms" (the rollup as last resort). Closed into the gate (ruling 14): `report:perf` fails over 1 s.
  - Phase 6c: `useState(expense?.date ?? localDateKey(new Date(), …))` was an impure initializer; fixed in the 6c review pass, and CLAUDE.md records that the expense dialogs use local state.
  - Phase 6c: `expenseLockedReasons` runs one query per owner in a list page. Accepted: at most 50 rows a page.
  - Phase 7b: a rate change entered later does not re-forecast history. By design: nothing is stored, so the forecast simply moves.
- [x] Phase 6c's deferred `invoiced` filter on the Expenses page (design decision 18), done 2026-11-10 in Phase 6d (a426be9): the Expenses page and the reports filter Invoiced / Not invoiced, and an invoiced expense is read-only.
- [x] Vercel automation bypass secret rotated, done 2026-11-04: the first kiosk acceptance test asserted on whole cookie objects, so its failure on preview run 41773136961 wrote `_vercel_jwt` unmasked into the public `playwright-report-preview` artifact. The owner deleted the artifact, regenerated the secret and updated `VERCEL_AUTOMATION_BYPASS_SECRET` in the Actions secrets; the test reads cookie names only since a25512f, and CLAUDE.md forbids asserting on whole cookies or headers.
- [x] Report leak guard, done 2026-11-05 ("e2e: keep secrets out of the public report"): lint refuses cookie and header dumps in `e2e/` (`cookieNames()` is the one reader), and `e2e:report-guard` deletes a report that carries a job secret or a JWT, inside zips too, before the preview and nightly workflows upload it.
- [x] Phase 5a operations: `CRON_SECRET` set in Vercel production and the 0013 migration applied to the shared database; done 2026-11-02 (4853308, "deploy: rebuild production to pick up CRON_SECRET").
- [x] Phase 5a review minor "the reminder email names a mute setting that has no UI yet": Profile → Timer settings has "Mute target reminders" (Phase 5b, 2026-11-03).

- [x] Phase 4 follow-ups, done 2026-10-31 ("phase 4 follow-ups: review fixes from the backlog"), each with a test that failed first:
  - Two transfers of ownership started together could leave two owners; the owner row now changes hands only while it is still the actor's, and the new owner only while an active admin.
  - Deactivation and removal raced a timer start; both now change the membership under the person's timer lock and stop the timer after it, and `startTimer` checks the membership under that lock.
  - The recalculation cursor followed its entry's live start (an entry moved later skipped the ones between); it now keeps the start as stored, with microseconds. Its claim read the job before the workspace lock (a merged earlier date left the total short); it reads it again after.
  - Re-rating the entries of a deleted project bound one parameter per entry and failed past 65,535; the ids now go as one array.
  - Routes answer a catalog service's refusal as 404 (unknown id), 409 (conflict) or 400 instead of 500, so the rates route's unknown target is a 404.
  - The import refuses an oversized upload (413) before reading it and malformed options with a 400; names an archived project or a template ("project X is archived") instead of planning a create the commit could not make; tells a member the same for an unknown address as for a refused one; and refuses an end equal to its start instead of importing 24 hours.
  - The Audit filter keeps one criterion chosen; "Pin as favourite" is not offered on someone else's entries; "Cancel a pending invitation" has its e2e test.
  - Tasks by group minors: a rename that keeps a task's groups leaves their rows alone; a task with no group can be renamed without picking one; "Tasks available" for a deactivated member lists nothing instead of an error; the import offers "Groups for new tasks" only to people who can create tasks; the settings form keys its confirmations on dedicated fields; groups are read only where they decide the answer (By-group mode, managers and members); plus a vacuous test removed, a mistitled case renamed, the task filter's probe explained and a non-null assertion gone.
- [x] The preview run passed its 10-minute budget (10.4 min on 2026-10-29 with 164 tests, 29.5 min of test time over 3 workers). The two slowest mature specs, `reports.spec.ts` (3.5 min) and `team.spec.ts` (2.2 min), are tagged `@nightly`: the preview lane skips them and `e2e-nightly.yml` runs them every night against a local production server. Done 2026-10-29 ("e2e: a nightly lane for the slowest specs; others.spec finds Max by session").
- [x] `others.spec.ts` "a manager's person picker lists only their people" looked Max Member up by name in the report options while `profile.spec.ts` was renaming him (the cross-spec race noted above); it now takes his id from his own session. Done 2026-10-29 (same commit).
- [x] `docs/E2E_COVERAGE.md` listed "Change a member's role — gap" although the ticked team line "a member's role, deactivation and removal" covers it; the duplicate line is gone. Done 2026-10-28 ("docs: drop the duplicate role-change coverage gap").
- [x] **Export bucket:** the owner created the private `timekeep-exports` bucket in Supabase Storage; `S3_EXPORT_BUCKET=timekeep-exports` is set for production and preview, `EXPORT_JOB_THRESHOLD=5` for previews only. The preview e2e passed 123/123 with the export-job test. Done 2026-10-26 ("docs: the export bucket is set up").
- [x] Phase 3 review minors (2026-10-25), all done 2026-10-25:
  - Report, export and tracker JSON routes answered unexpected errors with a bare 500 and logged nothing; they now log first (`routeErrorResponse`). A malformed Detailed cursor reached Postgres and gave 500; it is now a 400. ("routes: log unexpected failures; a malformed Detailed cursor is a 400")
  - `expireExportJobs` timed out running jobs by `createdAt`, so a late retry could be failed mid-build; `export_job.started_at` (0009) now dates the build. PDF jobs recorded 0 rows; they record the table's rows. Deleted users and workspaces left export files in the bucket; housekeeping sweeps any export file older than 7 days (a sweep, not a lifecycle rule: Supabase Storage has none). ("exports: time out by build start, record PDF rows, sweep orphaned files")
  - The Users filter listed active members only; it now adds anyone else with time in the workspace as "(former member)". ("reports: the Users filter offers former members")
  - Test gaps: week and month group keys, New York's fall-back date, "this year" on 1 January and the shared export's 413 ("tests: week and month keys, New York fall-back, 1 January, shared 413"); the 4 MB streaming cap is in `report-routes.test.ts`.
  - Filter changes used `replaceState`, so Back left the reports; discrete changes now push a history entry (typing still replaces). In the 375px sheet, a quick Escape after a picker closed nothing, because Radix keeps a closing popover as the top layer until its exit animation ends; popovers no longer animate out. The member Users-filter test now uses another member's real id. ("reports: Back undoes a filter change; Escape closes the filter sheet")
  - Migration 0007's index was built without `CONCURRENTLY`; nothing to redo at today's size, and CLAUDE.md now gives the procedure for an index on a large table.
- [x] Locally the `freshUser` fixture once timed out waiting for its verification email. Cause: the auth test "the check-email page resends the verification email" cleared all of Mailpit while other workers waited for their own email; it now deletes only its address's mail (`deleteMessagesTo`, unit-tested against Mailpit). Done 2026-10-25 ("e2e: clear one inbox, not Mailpit; longer keep-alive for the production server").
- [x] Against the local production server, a `page.request` call once failed with `ECONNRESET`: Node closes an idle keep-alive socket after 5 s. The Playwright web server now runs `next start --keepAliveTimeout 70000`. A race, so no test can show it; watch for a recurrence. Done 2026-10-25 ("e2e: clear one inbox, not Mailpit; longer keep-alive for the production server").
- [x] `/tracker-options` called `listTags`, which computed usage counts the picker discards, on every entry write; the pickers now read `listTagOptions`. Done 2026-10-22 ("tags: picker options without usage counts; the Tags page refuses a duplicate").
- [x] `dateRangeSchema` had no maximum span; a range is now at most a year (366 days). Done 2026-10-22 ("core: a date range is at most a year").
- [x] The Tags page's "New tag" never reported a duplicate (find-or-create dropped the colour and could return an archived tag); the page now refuses it, naming the archived case, while the picker's inline create still reuses. Done 2026-10-22 ("tags: picker options without usage counts; the Tags page refuses a duplicate").
- [x] Small cleanups: `createTask` and `updateTask` are one transaction each; `copyWeek` counts days in the zone (`daysBetweenInZone`); bulk project changes already stamped `updatedAt` through Drizzle's `$onUpdate` (the item's premise was wrong), and the tests now guard that. Done 2026-10-22 ("entries: bulk project changes stamp updatedAt; createTask is atomic; copyWeek counts days in the zone").
- [x] `profile.ts` and `team.ts` returned any `Error`'s message to the user; `userErrorMessage` now passes Better Auth's `APIError` through and both modules use it. Done 2026-10-22 ("actions: Better Auth errors pass through the shared mapping; profile and team use it").
- [x] CI ran only on pull requests and pushes to `main`, so a branch pushed without a PR reached Vercel with a stale lockfile unchecked; it now runs on every push of this repository's branches (the PR trigger stays for forks). Done 2026-10-22 ("ci: run on every push of this repository's branches").
- [x] A member whose picker still listed a project that was just archived or made private got the server's message on Start, but the picker only refreshed after the next options fetch, and the draft kept the dead project. Done 2026-10-21 ("tracker: a rejected Start refreshes the options and prunes the draft").
- [x] Add `pnpm --filter @timekeep/web e2e:coverage` to the commands table in `CLAUDE.md`. Done 2026-10-20 ("docs: e2e:coverage in the commands table").
- [x] Remote runs use `retries: 2`, which hides flaky tests unless someone reads the report. Fail the job on flaky tests, or report them in the job summary. Done 2026-10-20 ("e2e: a flaky test fails the run in CI"): failOnFlakyTests is on in CI and remote runs; a probe that passes only on retry exited 0 before and 1 after.
- [x] `fixtures.spec.ts` "two tests get different fresh users" depends on test order. Done 2026-10-20 ("e2e: fresh users near noon, with clear errors and an API slug"): replaced by "every freshUser is a new account with its own workspace", which signs up a second user itself; it fails when signUpFreshUser reuses an account.
- [x] Tests add manual entries at early times (00:05, 00:10) in Asia/Manila. A run that straddles Manila midnight can put them on different days. Done 2026-10-20 ("e2e: fresh users near noon, with clear errors and an API slug"): fresh users get a no-DST zone where it is about noon (e2e/helpers/time-zones.ts, unit-tested for every UTC hour and in July).
- [x] `freshUser` reads the workspace slug from the `Location` header of the `/` redirect. It breaks if that redirect changes; read it from an API instead. Done 2026-10-20 ("e2e: fresh users near noon, with clear errors and an API slug"): the slug comes from /api/auth/organization/list (exactly one workspace expected).
- [x] `freshUser` (`e2e/fixtures.ts`): when waiting for the verification email fails, the error drops the underlying cause. Done 2026-10-20 ("e2e: fresh users near noon, with clear errors and an API slug"): the error now carries the mail helper's reason and cause; seen missing before.
- [x] A `test.skip()` call inside a test body is invisible to `playwright test --list`, so `e2e:coverage` still counts that test as covered. Done 2026-10-20 ("e2e: skipping a test is a lint error"): no-restricted-syntax flags test.skip/test.fixme in e2e/; a probe spec with both linted clean before and fails after.
- [x] `parseCoverage` has no test for trailing spaces after the closing quote. Done 2026-10-20 ("coverage-check: spec paths, symlinked runs, trailing spaces"): test added; it fails when trailing whitespace handling is removed.
- [x] Tests are keyed by spec file name only; two specs with the same name in different folders would collide. Done 2026-10-20 ("coverage-check: spec paths, symlinked runs, trailing spaces"): specs are keyed by their path under e2e/; the two-folder test failed before.
- [x] The "run as a script" check compares `process.argv[1]` without resolving symlinks, so running it through a symlinked path silently does nothing. Done 2026-10-20 ("coverage-check: spec paths, symlinked runs, trailing spaces"): isMainModule compares real paths; the junction test failed before.
- [x] The workspace slug lock (`pg_advisory_xact_lock` in `createWorkspace`) covers the base slug only, not neighbouring suffixed slugs, so two sign-ups with different base names can still race for the same suffixed slug. Rare; the unique index turns it into an error, not bad data. Done 2026-10-20 ("workspaces: one lock for all slug allocation"): a single advisory lock now serialises slug allocation; workspaces.test.ts "gives distinct slugs when a name's suffixed slug is another name's base" failed before (duplicate neighbour-0-x-2).
- [x] Google sign-in on production. Done 2026-10-20: Vercel Production has `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (the local OAuth client, marked sensitive); the owner added the production redirect URI and origin in Google Cloud Console; production (`17ff9c6`) renders "Continue with Google" and starts OAuth at accounts.google.com with redirect_uri `https://time-keep-nine.vercel.app/api/auth/callback/google`. The owner confirmed a real Google sign-in works on 2026-10-20.
- [x] PROGRESS marked the e2e foundation done before the Vercel preview run was green. Resolved 2026-10-18: preview run 39128237619 passed 30/30 in 3.9 min on `2862a53`.
