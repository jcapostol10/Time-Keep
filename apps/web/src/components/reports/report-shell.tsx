"use client";

import { AUDIT_DEFAULT_PARAMS, type ReportView } from "@timekeep/core";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@timekeep/ui/components/dropdown-menu";
import { cn } from "@timekeep/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/page-header";
import { workspaceRoutes } from "@/lib/routes";

import { useTracker } from "../tracker/tracker-provider";
import { AuditFilter } from "./audit-filter";
import { ExportMenu } from "./export-menu";
import { FilterBar } from "./filter-bar";
import { reportHref, useReportQuery } from "./report-url";
import { RoundingToggle } from "./rounding-toggle";
import { ShareDialog } from "./share-dialog";

/** The three reports most people open: tabs. */
const TABS: { kind: ReportView; label: string }[] = [
  { kind: "summary", label: "Summary" },
  { kind: "detailed", label: "Detailed" },
  { kind: "weekly", label: "Weekly" },
];

/** The rest, in the "More reports" menu; each keeps its own URL. */
const MORE: { kind: ReportView; label: string }[] = [
  // Only for viewers who may see cost (Phase 6a).
  { kind: "profit", label: "Profit" },
  // Money spent on projects (Phase 6c), in the viewer's scope.
  { kind: "expenses", label: "Expenses" },
  { kind: "audit", label: "Audit" },
  { kind: "attendance", label: "Attendance" },
  // The published plan against tracked time (Phase 7b).
  { kind: "assignments", label: "Assignments" },
];

// Tighter on a phone: four tabs, the last of them a report's name, share 343px.
const TAB =
  "shrink-0 whitespace-nowrap border-b-2 px-2 py-2 text-sm font-medium transition-colors sm:px-3";
const TAB_ON = "border-primary text-foreground";
const TAB_OFF = "text-muted-foreground hover:text-foreground border-transparent";

/** The query another view opens with: the Audit tab adds its default criteria; the others drop them. */
function paramsFor(view: ReportView, params: string): string {
  const next = new URLSearchParams(params);
  if (view === "audit") {
    if (!next.has("audit")) {
      for (const [k, v] of new URLSearchParams(AUDIT_DEFAULT_PARAMS)) next.append(k, v);
    }
  } else {
    for (const key of ["audit", "shortMinutes", "longHours"]) next.delete(key);
  }
  return next.toString();
}

/**
 * The report views: three tabs, and a menu for the others, each a link that
 * keeps the query. On one of the menu's reports its button is the current tab
 * and carries the report's name.
 */
export function ReportNav({
  slug,
  view,
  params = "",
  canSeeCosts,
}: {
  slug: string;
  view: ReportView;
  params?: string;
  canSeeCosts: boolean;
}) {
  const more = MORE.filter((v) => v.kind !== "profit" || canSeeCosts);
  const here = more.find((v) => v.kind === view)?.label;
  return (
    <nav
      aria-label="Report views"
      // Should a long name still not fit, the row scrolls; the page never does.
      className="flex overflow-x-auto border-b [scrollbar-width:none] sm:gap-1"
    >
      {TABS.map((v) => (
        <Link
          key={v.kind}
          href={reportHref(slug, v.kind, paramsFor(v.kind, params))}
          aria-current={v.kind === view ? "page" : undefined}
          className={cn(TAB, v.kind === view ? TAB_ON : TAB_OFF)}
        >
          {v.label}
        </Link>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={here ? `More reports, showing ${here}` : "More reports"}
          data-current={here ? "true" : undefined}
          className={cn(TAB, "flex items-center gap-1", here ? TAB_ON : TAB_OFF)}
        >
          {here ?? (
            <span>
              More<span className="max-sm:sr-only"> reports</span>
            </span>
          )}
          <ChevronDownIcon className="size-3.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {more.map((v) => (
            <DropdownMenuItem key={v.kind} asChild>
              <Link
                href={reportHref(slug, v.kind, paramsFor(v.kind, params))}
                aria-current={v.kind === view ? "page" : undefined}
              >
                {v.label}
              </Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href={`${workspaceRoutes.reports(slug)}/exports`}>Exports</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href={`${workspaceRoutes.reports(slug)}/shared`}>Shared reports</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}

/** The frame every report shares: the view tabs (keeping the query), the filter bar, actions. */
export function ReportShell({
  view,
  actions,
  children,
}: {
  view: ReportView;
  actions?: ReactNode;
  children: ReactNode;
}) {
  // The Audit tab is the Detailed report with criteria: it exports and shares as Detailed.
  const kind = view === "audit" ? "detailed" : view;
  // Attendance is raw time per person: no share link, no rounding, only the people filters.
  const attendance = view === "attendance";
  // A plan is raw hours and internal: no rounding, no share link.
  const assignments = view === "assignments";
  // Expenses are money, not time: no rounding, no share link, their own filters.
  const expenses = view === "expenses";
  const { slug, canSeeCosts } = useTracker();
  const { params } = useReportQuery();

  return (
    <div className="space-y-4">
      <PageHeader
        wide
        title="Reports"
        actions={
          <>
            {actions}
            {attendance || expenses || assignments ? null : <RoundingToggle />}
            {/* A shared report is for clients: Profit and Expenses are never shared. */}
            {kind === "attendance" ||
            kind === "profit" ||
            kind === "expenses" ||
            kind === "assignments" ? null : (
              <ShareDialog kind={kind} />
            )}
            <ExportMenu kind={kind} />
          </>
        }
      />
      <ReportNav slug={slug} view={view} params={params} canSeeCosts={canSeeCosts} />
      <FilterBar
        extra={view === "audit" ? <AuditFilter /> : null}
        peopleOnly={attendance}
        expenses={expenses}
        plan={assignments}
      />
      {children}
    </div>
  );
}
