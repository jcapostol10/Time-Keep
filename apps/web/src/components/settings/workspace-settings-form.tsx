"use client";

import {
  DURATION_FORMATS,
  lockSettingsCheck,
  TIME_FORMATS,
  WEEK_START_DAYS,
  WEEKDAY_LABELS,
  workspaceNameSchema,
  workspaceSettingsSchema,
} from "@timekeep/core";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@timekeep/ui/components/alert-dialog";
import { Button } from "@timekeep/ui/components/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@timekeep/ui/components/form";
import { Input } from "@timekeep/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@timekeep/ui/components/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { type z } from "zod";

import { ApprovalFields } from "@/components/settings/approval-fields";
import { CurrencySelect } from "@/components/currency-select";
import { RulesFields, SettingsSection } from "@/components/settings/rules-fields";
import { TimezoneSelect } from "@/components/settings/timezone-select";
import { updateWorkspaceSettingsAction } from "@/server/actions/workspaces";

const schema = workspaceSettingsSchema
  .extend({ name: workspaceNameSchema })
  .superRefine(lockSettingsCheck);
type Values = z.infer<typeof schema>;

const DURATION_LABELS: Record<(typeof DURATION_FORMATS)[number], string> = {
  "hh:mm:ss": "Full (1:30:00)",
  "hh:mm": "Compact (1:30)",
  decimal: "Decimal (1.50)",
};

export function WorkspaceSettingsForm({
  slug,
  defaultValues,
  readOnly,
}: {
  slug: string;
  defaultValues: Values;
  readOnly: boolean;
}) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues });

  // Changes the server asks about first: a new currency relabels existing rates
  // (decision 4); tasks by group hides tasks that have no group (decision 11).
  const [confirm, setConfirm] = useState<{
    field: ConfirmField;
    values: Values;
    confirmed: ConfirmField[];
    message: string;
  } | null>(null);

  async function onSubmit(values: Values, confirmed: ConfirmField[] = []) {
    const result = await updateWorkspaceSettingsAction(slug, {
      ...values,
      confirmCurrencyChange: confirmed.includes("currency"),
      confirmTaskVisibility: confirmed.includes("taskVisibility"),
      confirmApprovalOff: confirmed.includes("approvalOff"),
      confirmTimezoneChange: confirmed.includes("timezone"),
    });
    if (!result.ok) {
      // The server asks by naming the confirmation it needs, never the setting itself,
      // so a validation error on a field is shown as an error, not as a prompt.
      const field = CONFIRM_FIELDS.find(
        (f) => result.fieldErrors?.[CONFIRM_KEY[f]]?.[0] !== undefined && !confirmed.includes(f),
      );
      if (field) {
        setConfirm({
          field,
          values,
          confirmed,
          message: result.fieldErrors![CONFIRM_KEY[field]]![0]!,
        });
      } else toast.error(result.error);
      return;
    }
    toast.success("Workspace settings saved");
    form.reset(values);
  }

  const dialog = confirm ? CONFIRM_COPY[confirm.field] : null;

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => onSubmit(values))}
        className="max-w-xl space-y-10"
        noValidate
      >
        <fieldset disabled={readOnly} className="space-y-10">
          <SettingsSection
            id="general"
            title="General"
            description="The workspace's name, its timezone, and how times, durations and money are shown."
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Workspace name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="timezone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Timezone</FormLabel>
                  <TimezoneSelect value={field.value} onChange={field.onChange} />
                  <FormDescription>Default for members who have not set their own.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid items-start gap-6 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="weekStart"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Week starts on</FormLabel>
                    <Select
                      value={String(field.value)}
                      onValueChange={(v) => field.onChange(Number(v))}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {WEEK_START_DAYS.map((d) => (
                          <SelectItem key={d} value={String(d)}>
                            {WEEKDAY_LABELS[d]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="timeFormat"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Time format</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TIME_FORMATS.map((f) => (
                          <SelectItem key={f} value={f}>
                            {f === "12h" ? "12-hour (2:30 PM)" : "24-hour (14:30)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="durationFormat"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration format</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {DURATION_FORMATS.map((f) => (
                          <SelectItem key={f} value={f}>
                            {DURATION_LABELS[f]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="currency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Currency</FormLabel>
                    <FormControl>
                      <CurrencySelect
                        value={field.value}
                        onChange={(code) => code && field.onChange(code)}
                      />
                    </FormControl>
                    <FormDescription>What rates and amounts are in.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </SettingsSection>

          <RulesFields />
          <ApprovalFields />
        </fieldset>

        {readOnly ? (
          <p className="text-muted-foreground text-sm">
            Only admins and the owner can change these settings.
          </p>
        ) : (
          <Button type="submit" disabled={form.formState.isSubmitting || !form.formState.isDirty}>
            {form.formState.isSubmitting ? <Loader2Icon className="animate-spin" /> : null}
            Save settings
          </Button>
        )}
      </form>
      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => (open ? null : setConfirm(null))}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialog?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {confirm?.field === "currency" ? `Keep ${defaultValues.currency}` : dialog?.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const pending = confirm;
                setConfirm(null);
                if (pending) void onSubmit(pending.values, [...pending.confirmed, pending.field]);
              }}
            >
              {dialog?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}

type ConfirmField = "currency" | "taskVisibility" | "approvalOff" | "timezone";
const CONFIRM_FIELDS: ConfirmField[] = ["currency", "taskVisibility", "approvalOff", "timezone"];
const CONFIRM_KEY: Record<
  ConfirmField,
  "confirmCurrencyChange" | "confirmTaskVisibility" | "confirmApprovalOff" | "confirmTimezoneChange"
> = {
  currency: "confirmCurrencyChange",
  taskVisibility: "confirmTaskVisibility",
  approvalOff: "confirmApprovalOff",
  timezone: "confirmTimezoneChange",
};
const CONFIRM_COPY: Record<ConfirmField, { title: string; cancel: string; action: string }> = {
  currency: { title: "Change the workspace currency?", cancel: "Keep", action: "Change currency" },
  taskVisibility: {
    title: "Show tasks by group?",
    cancel: "Keep everyone",
    action: "Switch to by group",
  },
  approvalOff: {
    title: "Turn approval off?",
    cancel: "Keep approval on",
    action: "Turn off and withdraw",
  },
  timezone: {
    title: "Move approved periods?",
    cancel: "Keep the current setting",
    action: "Change anyway",
  },
};
