"use client";

import { formatDuration } from "@timekeep/core";
import { Skeleton } from "@timekeep/ui/components/skeleton";
import { useMemo } from "react";

import { detailedHref, detailedParams } from "@/lib/report-links";

import { useTracker } from "../tracker/tracker-provider";
import { GroupByControl } from "./group-by-control";
import { amountText } from "./money-cell";
import { useReportQuery } from "./report-url";
import { SummaryCharts } from "./summary-charts";
import { SummaryTable } from "./summary-table";
import { useReportOptions, useSummary } from "./use-report";

const FIGURE = "text-foreground font-semibold tabular-nums";

export function SummaryView() {
  const { slug, viewer } = useTracker();
  const { query, params, set } = useReportQuery();
  const { data } = useSummary(slug, params);
  const { data: options } = useReportOptions(slug);

  const projectColours = useMemo(
    () => new Map((options?.projects ?? []).map((p) => [p.id, p.color])),
    [options],
  );
  const fmt = (seconds: number) => formatDuration(seconds, viewer.durationFormat);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm">{data?.range.label ?? "…"}</p>
          {/* The total, and on its baseline what it is made of. */}
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p
              className="font-display text-display font-semibold tabular-nums"
              data-testid="report-total"
            >
              {data ? fmt(data.totals.durationSeconds) : "…"}
            </p>
            {data ? (
              <p
                className="text-muted-foreground flex flex-wrap gap-x-5 text-sm"
                data-testid="report-facts"
              >
                <span>
                  <span className={FIGURE}>{fmt(data.totals.billableSeconds)}</span> billable
                </span>
                {data.money ? (
                  <span className={FIGURE}>{amountText(data.totals, data.money.currency)}</span>
                ) : null}
                <span>
                  {data.totals.entryCount} {data.totals.entryCount === 1 ? "entry" : "entries"}
                </span>
              </p>
            ) : null}
          </div>
        </div>
        <GroupByControl value={query.groupBy} onChange={(groupBy) => set({ groupBy })} />
      </div>
      {data ? (
        // One surface: the chart and the table are two readings of the same totals.
        <div data-testid="summary-surface" className="bg-card overflow-hidden rounded-lg border">
          <SummaryCharts report={data} durationFormat={viewer.durationFormat} />
          <SummaryTable
            report={data}
            durationFormat={viewer.durationFormat}
            projectColours={projectColours}
            linkFor={(steps) =>
              detailedHref(slug, detailedParams(query, steps, data.range, viewer.timezone))
            }
          />
        </div>
      ) : (
        <Skeleton className="h-64 w-full" />
      )}
    </div>
  );
}
