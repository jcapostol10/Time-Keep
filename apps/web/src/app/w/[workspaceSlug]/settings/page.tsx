import {
  can,
  DEFAULT_WORKSPACE_SETTINGS,
  type WorkspaceSettingsInput,
  workspaceSettingsSchema,
} from "@timekeep/core";
import { getDb, type WorkspaceSettings } from "@timekeep/db";
import type { Metadata } from "next";

import { PageHeader } from "@/components/page-header";
import { RateCell } from "@/components/rates/rate-cell";
import { RecalcBanner } from "@/components/rates/recalc-banner";
import { type SettingsSectionLink, SettingsNav } from "@/components/settings/settings-nav";
import { TargetsCard } from "@/components/settings/targets-card";
import { WorkspaceSettingsForm } from "@/components/settings/workspace-settings-form";
import { workspaceRoutes } from "@/lib/routes";
import { viewerFor } from "@/server/authz";
import { currentRate } from "@/server/rates";
import { listTargetRules } from "@/server/targets";
import { assigneeOptions } from "@/server/time-off/people";
import { requireWorkspacePage } from "@/server/workspace-access";

export const metadata: Metadata = { title: "Settings" };

/** The settings form's sections, in page order: the ids of their headings. */
const FORM_SECTIONS: SettingsSectionLink[] = [
  { id: "general", label: "General" },
  { id: "rounding", label: "Rounding" },
  { id: "visibility", label: "Who can see what" },
  { id: "creators", label: "Who can create" },
  { id: "required-fields", label: "Required fields" },
  { id: "force-timer", label: "Force timer" },
  { id: "breaks", label: "Breaks" },
  { id: "cost-profit", label: "Cost and profit" },
  { id: "budgets", label: "Budgets" },
  { id: "approval", label: "Approval" },
  { id: "lock", label: "Lock entries" },
];

/**
 * The form's values from the settings row. A stored value outside the
 * vocabularies (a hand-edited rule) falls back to the defaults for the rules
 * rather than failing the page; the general fields are always valid.
 */
function settingsValues(row: WorkspaceSettings): WorkspaceSettingsInput {
  const parsed = workspaceSettingsSchema.safeParse(row);
  if (parsed.success) return parsed.data;
  return {
    ...DEFAULT_WORKSPACE_SETTINGS,
    timezone: row.timezone,
    weekStart: row.weekStart as WorkspaceSettingsInput["weekStart"],
    timeFormat: row.timeFormat,
    durationFormat: row.durationFormat,
    currency: row.currency,
  };
}

export default async function SettingsPage({ params }: PageProps<"/w/[workspaceSlug]/settings">) {
  const { workspaceSlug } = await params;
  const ctx = await requireWorkspacePage(workspaceSlug);
  const viewer = await viewerFor(ctx);
  const showRates = can(viewer.actor, "rate.view", { kind: "none" });
  const workspaceRate = showRates
    ? await currentRate(getDb(), viewer, { level: "workspace" })
    : null;
  const manageTargets = can(viewer.actor, "target.manage", { kind: "none" });
  const [targets, options] = manageTargets
    ? await Promise.all([
        listTargetRules(getDb(), viewer),
        assigneeOptions(getDb(), ctx.workspace.id),
      ])
    : [[], { people: [], groups: [] }];

  const sections = [
    ...FORM_SECTIONS,
    ...(showRates ? [{ id: "billable-rate", label: "Billable rate" }] : []),
    ...(manageTargets ? [{ id: "targets", label: "Targets" }] : []),
  ];
  // Settings that live with their feature: links out, for those who manage them.
  const links = [
    ...(can(viewer.actor, "timeOff.manage", { kind: "none" })
      ? [{ href: workspaceRoutes.timeOff(workspaceSlug, "policies"), label: "Time off" }]
      : []),
    ...(can(viewer.actor, "invoice.manage", { kind: "none" })
      ? [{ href: workspaceRoutes.invoices(workspaceSlug, "settings"), label: "Invoicing" }]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Workspace settings"
        description="Name, timezone and how times and durations are shown across the workspace."
      />
      {showRates ? <RecalcBanner slug={workspaceSlug} /> : null}
      {/* From 1024px the sections sit beside their nav; below, under a select. */}
      <div className="lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12">
        <SettingsNav sections={sections} links={links} />
        <div className="min-w-0 max-lg:pt-6">
          <WorkspaceSettingsForm
            slug={workspaceSlug}
            readOnly={!can(viewer.actor, "workspace.update", { kind: "workspace" })}
            defaultValues={{ name: ctx.workspace.name, ...settingsValues(ctx.settings) }}
          />
          {showRates ? (
            <section aria-labelledby="billable-rate" className="mt-10 max-w-xl space-y-2">
              <h2
                id="billable-rate"
                className="scroll-mt-32 text-base font-semibold lg:scroll-mt-24"
              >
                Billable rate
              </h2>
              <p className="text-muted-foreground text-sm">
                The workspace default. A member, project, project member or task rate takes
                precedence.
              </p>
              <RateCell
                slug={workspaceSlug}
                target={{ level: "workspace" }}
                title="Workspace billable rate"
                currency={ctx.settings.currency}
                timezone={ctx.settings.timezone}
                current={workspaceRate?.amountMinor ?? null}
              />
            </section>
          ) : null}
          {manageTargets ? (
            <TargetsCard
              slug={workspaceSlug}
              rules={targets}
              people={options.people}
              groups={options.groups}
            />
          ) : null}
        </div>
      </div>
    </>
  );
}
