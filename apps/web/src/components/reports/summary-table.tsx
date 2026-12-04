"use client";

import {
  type DrillStep,
  type DurationFormat,
  formatDuration,
  formatMoney,
  hasProfit,
  type ReportGroup,
  type ReportTotals,
} from "@timekeep/core";
import { Button } from "@timekeep/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@timekeep/ui/components/table";
import { cn } from "@timekeep/ui/lib/utils";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";

import type { SummaryReport } from "@/lib/report-types";

import { ProgressBar } from "../projects/progress-bar";
import { GROUP_LABELS } from "./group-by-control";
import { CostNotes, MoneyCell } from "./money-cell";

function groupPath(parents: string[], group: ReportGroup): string {
  return [...parents, `${group.key}:${group.id ?? ""}`].join("/");
}

/**
 * The grouped totals, one level per key, each group collapsible. With `linkFor`, each
 * group's name links to the Detailed report behind it (not on the public share page).
 * No frame of its own: it sits under the charts on the Summary's one surface.
 */
export function SummaryTable({
  report,
  durationFormat,
  linkFor,
  projectColours,
}: {
  report: SummaryReport;
  durationFormat: DurationFormat;
  linkFor?: (steps: DrillStep[]) => string;
  /** With it, a project row leads with its colour (not on the public share page). */
  projectColours?: ReadonlyMap<string, string>;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const fmt = (seconds: number) => formatDuration(seconds, durationFormat);
  const money = report.money;
  // Cost and profit, in the workspace currency, for viewers who may see them (Phase 6a).
  const costs = money?.costs ?? false;
  const costCells = (t: ReportTotals) =>
    money && costs ? (
      <>
        <TableCell className="text-right tabular-nums">
          {formatMoney(t.costMinor, money.currency)}
        </TableCell>
        <TableCell className="text-right tabular-nums">
          {hasProfit(t) ? formatMoney(t.profitMinor, money.currency) : "—"}
        </TableCell>
      </>
    ) : null;

  function toggle(path: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function rows(
    groups: ReportGroup[],
    level: number,
    parents: string[],
    steps: DrillStep[],
  ): React.ReactNode {
    return groups.map((g) => {
      const path = groupPath(parents, g);
      const here = [...steps, { key: g.key, id: g.id }];
      const open = !collapsed.has(path);
      const hasChildren = g.children.length > 0;
      return (
        <Fragment key={path}>
          <TableRow data-level={level}>
            <TableCell className="w-8 p-1">
              {hasChildren ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={open ? "Collapse" : "Expand"}
                  aria-expanded={open}
                  onClick={() => toggle(path)}
                >
                  {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
                </Button>
              ) : null}
            </TableCell>
            <TableCell
              style={{ paddingLeft: `${level * 24 + 8}px` }}
              className={level === 0 ? "font-medium" : undefined}
            >
              <span className="flex items-center gap-2">
                {projectColours && g.key === "project" ? (
                  <span
                    data-project-dot
                    aria-hidden
                    className={cn(
                      "size-2 shrink-0 rounded-full",
                      g.id && projectColours.has(g.id) ? null : "bg-muted-foreground/40",
                    )}
                    style={
                      g.id && projectColours.has(g.id)
                        ? { backgroundColor: projectColours.get(g.id) }
                        : undefined
                    }
                  />
                ) : null}
                {linkFor ? (
                  <Link href={linkFor(here)} className="hover:underline">
                    {g.label}
                  </Link>
                ) : (
                  g.label
                )}
              </span>
              {g.key === "project" && g.id && report.progress?.[g.id] ? (
                <ProgressBar
                  progress={report.progress[g.id]!}
                  durationFormat={durationFormat}
                  className="mt-1 max-w-56 whitespace-normal"
                />
              ) : null}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {fmt(g.totals.durationSeconds)}
            </TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">
              {fmt(g.totals.billableSeconds)}
            </TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">
              {g.totals.entryCount}
            </TableCell>
            {money ? (
              <TableCell className="text-right tabular-nums">
                <MoneyCell amounts={g.totals} currency={money.currency} />
              </TableCell>
            ) : null}
            {costCells(g.totals)}
          </TableRow>
          {hasChildren && open ? rows(g.children, level + 1, [...parents, path], here) : null}
        </Fragment>
      );
    });
  }

  if (report.groups.length === 0) {
    return (
      <p className="text-muted-foreground border-t p-8 text-center text-sm">
        No time in this range.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto border-t">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8" />
            <TableHead>{report.groupBy.map((k) => GROUP_LABELS[k]).join(" › ")}</TableHead>
            <TableHead className="text-right">Duration</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Billable</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Entries</TableHead>
            {money ? <TableHead className="text-right">Amount</TableHead> : null}
            {costs ? (
              <>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-right">Profit</TableHead>
              </>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>{rows(report.groups, 0, [], [])}</TableBody>
        <TableFooter>
          <TableRow>
            <TableCell />
            <TableCell>Total</TableCell>
            <TableCell className="text-right tabular-nums">
              {fmt(report.totals.durationSeconds)}
            </TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">
              {fmt(report.totals.billableSeconds)}
            </TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">
              {report.totals.entryCount}
            </TableCell>
            {money ? (
              <TableCell className="text-right tabular-nums">
                <MoneyCell amounts={report.totals} currency={money.currency} />
              </TableCell>
            ) : null}
            {costCells(report.totals)}
          </TableRow>
        </TableFooter>
      </Table>
      {money && report.totals.unratedCount > 0 ? (
        <p className="text-muted-foreground border-t px-3 py-2 text-xs">
          {report.totals.unratedCount} billable{" "}
          {report.totals.unratedCount === 1 ? "entry has" : "entries have"} no rate, so{" "}
          {report.totals.unratedCount === 1 ? "its amount is" : "their amounts are"} missing.
        </p>
      ) : null}
      {costs ? <CostNotes totals={report.totals} /> : null}
      {report.groupBy.includes("tag") ? (
        <p className="text-muted-foreground border-t px-3 py-2 text-xs">
          An entry with several tags counts under each of them, so tag totals can exceed the total.
        </p>
      ) : null}
    </div>
  );
}
