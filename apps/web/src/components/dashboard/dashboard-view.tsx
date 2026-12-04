"use client";

import { formatDuration, formatTimeOfDay, localDateKey } from "@timekeep/core";
import { Skeleton } from "@timekeep/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFrame,
  TableHead,
  TableHeader,
  TableRow,
} from "@timekeep/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@timekeep/ui/components/tabs";
import { cn } from "@timekeep/ui/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { fetchJson } from "@/lib/fetch-json";
import { LiveDot } from "@/components/dashboard/live-dot";
import { detailedHref } from "@/lib/report-links";
import type { DashboardMe, TeamMember } from "@/server/dashboard";

import { ProgressBar } from "../projects/progress-bar";
import { DatePresetMenu } from "../reports/date-preset-menu";
import { hourLabel, hourTicks } from "../reports/hour-ticks";
import { amountText } from "../reports/money-cell";
import { useReportQuery } from "../reports/report-url";
import { trackerKeys } from "../tracker/query-keys";
import { useTracker } from "../tracker/tracker-provider";
import { useTrackerOptions } from "../tracker/use-tracker-cache";

const tooltipStyle = {
  background: "var(--popover)",
  borderColor: "var(--border)",
  color: "var(--popover-foreground)",
  borderRadius: 8,
  fontSize: 12,
};

const TODAY = "Today";

/** A day under the chart: today's is ink and says so. */
function DayTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const today = payload?.value === TODAY;
  return (
    <text
      x={x}
      y={y}
      dy={12}
      textAnchor="middle"
      fontSize={12}
      fontWeight={today ? 600 : 400}
      fill={today ? "var(--foreground)" : "var(--muted-foreground)"}
    >
      {payload?.value}
    </text>
  );
}

/** The project a most tracked item is on, read from the link the server built for it. */
function projectIdOf(detailedParams: string): string | null {
  return new URLSearchParams(detailedParams).get("projectIds");
}

function MeTab({ data }: { data: DashboardMe | undefined }) {
  const { slug, viewer } = useTracker();
  // The pickers' projects: every member may read them, Reports page or not.
  const { data: options } = useTrackerOptions(slug);
  const fmt = (s: number) => formatDuration(s, viewer.durationFormat);
  if (!data) return <Skeleton className="h-64 w-full" />;
  const todayKey = localDateKey(new Date(), viewer.timezone);
  const bars = data.series.map((p) => ({
    label: p.key === todayKey ? TODAY : p.label,
    seconds: p.billableSeconds + p.nonBillableSeconds,
  }));
  const ticks = hourTicks(Math.max(0, ...bars.map((b) => b.seconds)));
  const colours = new Map((options?.projects ?? []).map((p) => [p.id, p.color]));
  const most = data.mostTracked;
  const longest = Math.max(1, ...most.map((m) => m.seconds));
  // The top project's budget sits on its first row; under the list when it has none there.
  const budget = data.topProject?.progress ?? null;
  const budgetRow = budget ? most.findIndex((m) => m.projectName === data.topProject?.label) : -1;
  return (
    <div className="space-y-6">
      {/*
        The period in one figure and one line: no frame, no tiles. What the
        number is made of follows in words.
      */}
      <section aria-label="Summary" className="space-y-1">
        <p
          className="font-display text-display-lg font-semibold tabular-nums"
          data-testid="dashboard-total"
        >
          {fmt(data.totals.durationSeconds)}
        </p>
        <p className="text-muted-foreground text-sm sm:truncate" data-testid="dashboard-facts">
          <span className="tabular-nums">{fmt(data.totals.billableSeconds)}</span> billable
          {data.money ? (
            <>
              {" · "}
              <span className="tabular-nums" data-testid="dashboard-amount">
                {amountText(data.totals, data.money.currency)}
              </span>
            </>
          ) : null}
          {data.topProject ? (
            <>
              {" · "}
              <span data-testid="dashboard-top-project">mostly {data.topProject.label}</span>
            </>
          ) : null}
        </p>
      </section>
      {/* The one border on the page: the days and what filled them. */}
      <div
        data-testid="dashboard-chart"
        className="bg-card grid gap-x-6 gap-y-4 rounded-lg border p-4 lg:grid-cols-[2fr_1fr]"
      >
        {/* As tall as the list beside it from lg, so the frame has no hole under the chart. */}
        <div className="relative h-64 min-w-0 lg:h-auto lg:min-h-64">
          <div className="h-full lg:absolute lg:inset-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bars} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={<DayTick />}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                />
                <YAxis
                  // Whole hours, evenly spaced; an empty range still gets a scale.
                  ticks={ticks}
                  domain={[0, ticks.at(-1) ?? 3600]}
                  tickFormatter={hourLabel}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                />
                <Tooltip
                  cursor={{ fill: "var(--accent)", opacity: 0.4 }}
                  contentStyle={tooltipStyle}
                  formatter={(v) => [fmt(Number(v ?? 0)), "Time"]}
                />
                <Bar
                  dataKey="seconds"
                  fill="var(--primary)"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <section className="min-w-0">
          <h2 className="mb-3 text-sm font-medium">Most tracked</h2>
          {most.length === 0 ? (
            <p className="text-muted-foreground text-sm">No time in this range.</p>
          ) : (
            <ol aria-label="Most tracked" className="space-y-2.5">
              {most.map((m, i) => {
                const colour = colours.get(projectIdOf(m.detailedParams) ?? "");
                return (
                  <li key={`${m.description}|${m.projectName ?? ""}`} className="space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span
                        data-project-dot
                        aria-hidden
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          colour ? null : "bg-muted-foreground/40",
                        )}
                        style={colour ? { backgroundColor: colour } : undefined}
                      />
                      <Link
                        href={detailedHref(slug, m.detailedParams)}
                        className="min-w-0 truncate hover:underline"
                      >
                        {m.description || "(no description)"}
                        {m.projectName ? (
                          <span className="text-muted-foreground"> · {m.projectName}</span>
                        ) : null}
                      </Link>
                      <span className="ml-auto shrink-0 font-medium tabular-nums">
                        {fmt(m.seconds)}
                      </span>
                    </div>
                    {/* Its share of the longest item: a hairline, not a second chart. */}
                    <div className="bg-muted ml-4 h-0.5 overflow-hidden rounded-full" aria-hidden>
                      <div
                        data-share
                        className="bg-primary h-full rounded-full"
                        style={{ width: `${Math.round((m.seconds / longest) * 100)}%` }}
                      />
                    </div>
                    {budget && i === budgetRow ? (
                      <ProgressBar
                        progress={budget}
                        durationFormat={viewer.durationFormat}
                        className="ml-4 pt-1"
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
          {budget && budgetRow === -1 ? (
            <div className="mt-3 text-sm">
              <p className="font-medium">{data.topProject?.label}</p>
              <ProgressBar
                progress={budget}
                durationFormat={viewer.durationFormat}
                className="mt-1"
              />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

const TEAM_POLL = {
  // Who is tracking right now: poll, and refetch when the tab comes back.
  refetchInterval: 30_000,
  refetchOnWindowFocus: true,
  placeholderData: keepPreviousData,
} as const;

/** The route's totals for one fixed range ("" is this week, the query's default). */
function useTeam(slug: string, params: string) {
  return useQuery({
    queryKey: [...trackerKeys.report(slug, "dashboard-team", params)],
    queryFn: () =>
      fetchJson<{ members: TeamMember[] }>(
        `/api/w/${slug}/dashboard/team${params ? `?${params}` : ""}`,
      ),
    ...TEAM_POLL,
  });
}

/**
 * The team as a table: who is tracking now and what, then today and this week.
 * Always those two ranges, whatever the Me tab's is: this tab answers "what is
 * happening", and a report answers the rest.
 */
function TeamTab({ slug }: { slug: string }) {
  const { viewer } = useTracker();
  const fmt = (s: number) => formatDuration(s, viewer.durationFormat);
  const { data: week } = useTeam(slug, "");
  const { data: day } = useTeam(slug, "preset=today");
  if (!week || !day) return <Skeleton className="h-48 w-full" />;
  const today = new Map(day.members.map((m) => [m.userId, m.totalSeconds]));
  return (
    <TableFrame>
      <Table aria-label="Team">
        <TableHeader>
          <TableRow>
            <TableHead>Person</TableHead>
            <TableHead>Now</TableHead>
            <TableHead className="text-right">Today</TableHead>
            <TableHead className="text-right">This week</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {week.members.map((m) => {
            const what = m.latest
              ? `${m.latest.description || "(no description)"}${
                  m.latest.projectName ? ` · ${m.latest.projectName}` : ""
                }`
              : null;
            return (
              <TableRow key={m.userId} aria-label={m.name}>
                <TableCell className="whitespace-nowrap font-medium">{m.name}</TableCell>
                <TableCell className="max-w-md">
                  {m.running && what ? (
                    <LiveDot label="Tracking now">{what}</LiveDot>
                  ) : m.latest && what ? (
                    <span className="text-muted-foreground block truncate">
                      {what}
                      {" · "}
                      {formatTimeOfDay(
                        new Date(m.latest.start),
                        viewer.timezone,
                        viewer.timeFormat,
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">No time yet</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {fmt(today.get(m.userId) ?? 0)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {fmt(m.totalSeconds)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableFrame>
  );
}

/** Me and, for team readers, Team; the range is the URL's, like a report's. */
export function DashboardView({ canSeeTeam }: { canSeeTeam: boolean }) {
  const { slug, viewer } = useTracker();
  const { query, params, set } = useReportQuery();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const tab = canSeeTeam && searchParams.get("tab") === "team" ? "team" : "me";
  const { data: me } = useQuery({
    queryKey: [...trackerKeys.report(slug, "dashboard-me", params)],
    queryFn: () =>
      fetchJson<DashboardMe>(`/api/w/${slug}/dashboard/me${params ? `?${params}` : ""}`),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });

  function setTab(next: string) {
    const search = new URLSearchParams(searchParams.toString());
    if (next === "team") search.set("tab", "team");
    else search.delete("tab");
    const s = search.toString();
    window.history.replaceState(null, "", s ? `${pathname}?${s}` : pathname);
  }

  const range = <DatePresetMenu query={query} prefs={viewer} onChange={set} />;
  return canSeeTeam ? (
    <Tabs value={tab} onValueChange={setTab} className="gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <TabsList>
          <TabsTrigger value="me">Me</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
        </TabsList>
        {/* The range is the Me tab's: Team is always today and this week. */}
        {tab === "me" ? range : null}
      </div>
      <TabsContent value="me">
        <MeTab data={me} />
      </TabsContent>
      <TabsContent value="team">
        <TeamTab slug={slug} />
      </TabsContent>
    </Tabs>
  ) : (
    <div className="space-y-6">
      {range}
      <MeTab data={me} />
    </div>
  );
}
