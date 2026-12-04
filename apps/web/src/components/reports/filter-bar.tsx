"use client";

import { NONE_ID } from "@timekeep/core";
import { Button } from "@timekeep/ui/components/button";
import { Input } from "@timekeep/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@timekeep/ui/components/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@timekeep/ui/components/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@timekeep/ui/components/popover";
import { SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { useMediaQuery } from "@/hooks/use-media-query";

import { useExpenseCategories } from "../expenses/use-expenses";
import { useTracker } from "../tracker/tracker-provider";
import { DatePresetMenu } from "./date-preset-menu";
import { InvoicedSelect } from "./invoiced-select";
import { MultiSelectFilter } from "./multi-select-filter";
import { useReportQuery } from "./report-url";
import { useReportOptions } from "./use-report";

interface Chip {
  key: string;
  /** What the filter is called on its remove button ("Projects"). */
  name: string;
  text: string;
  clear: () => void;
}

/** "Projects: Acme +2": the first chosen name and how many more. */
function chosenText(
  label: string,
  ids: string[],
  options: { id: string; name: string }[] | null | undefined,
  none?: string,
): string {
  const names = ids.map((id) =>
    id === NONE_ID && none ? none : options?.find((o) => o.id === id)?.name,
  );
  const first = names.find((n) => n !== undefined);
  // The options have not loaded (or no longer list it): say how many.
  if (first === undefined) return `${label}: ${ids.length}`;
  return ids.length === 1 ? `${label}: ${first}` : `${label}: ${first} +${ids.length - 1}`;
}

/**
 * One row: the range, a "Filters" button that says how many are on, and each
 * active filter as a chip that takes it off. The filter set opens in a popover,
 * and in a sheet below md. Every filter writes to the URL.
 * `peopleOnly`: the range and Users / Groups (the Attendance tab has no entry filters).
 * `expenses`: the Expenses tab's filters: no tasks, tags, type or text; categories instead.
 * `plan`: the Assignments tab's: people, groups, clients and projects only (a plan has no
 * tasks, tags, billing or text).
 */
export function FilterBar({
  extra,
  peopleOnly = false,
  expenses = false,
  plan = false,
}: {
  extra?: React.ReactNode;
  peopleOnly?: boolean;
  expenses?: boolean;
  plan?: boolean;
} = {}) {
  const { slug, viewer } = useTracker();
  const { query, set } = useReportQuery();
  const { data: options } = useReportOptions(slug);
  const { data: categories } = useExpenseCategories(slug, false, expenses);
  const [text, setText] = useState(query.description);
  const [shown, setShown] = useState(query.description);
  const [open, setOpen] = useState(false);
  // Back (or a link) changed the description: the box follows the URL, or the
  // debounce below would write the old text straight back.
  if (shown !== query.description) {
    setShown(query.description);
    setText(query.description);
  }

  // Typed text reaches the URL after a pause, not on every key.
  useEffect(() => {
    if (text === query.description) return;
    const handle = setTimeout(() => set({ description: text }, { replace: true }), 400);
    return () => clearTimeout(handle);
  }, [text, query.description, set]);

  const entryFilters = !peopleOnly && !expenses && !plan;
  const chips: Chip[] = [];
  const list = (
    key: "userIds" | "groupIds" | "clientIds" | "projectIds" | "taskIds" | "tagIds" | "categoryIds",
    label: string,
    names: { id: string; name: string }[] | null | undefined,
    none?: string,
  ) => {
    const ids = query[key];
    if (ids.length === 0) return;
    chips.push({
      key,
      name: label,
      text: chosenText(label, ids, names, none),
      clear: () => set({ [key]: [] }),
    });
  };
  // Users and Groups only for those offered them: a member is pinned to themselves
  // whatever the URL says, and has no such filter to take off.
  if (options?.users) list("userIds", "Users", options.users);
  if (options?.groups) list("groupIds", "Groups", options.groups);
  if (!peopleOnly) {
    list("clientIds", "Clients", options?.clients, "Without client");
    list("projectIds", "Projects", options?.projects, "Without project");
    if (expenses) list("categoryIds", "Categories", categories);
    if (entryFilters) {
      list("taskIds", "Tasks", options?.tasks, "Without task");
      list("tagIds", "Tags", options?.tags, "Without tag");
    }
    if (!plan && query.billable !== "all") {
      chips.push({
        key: "billable",
        name: "Billable",
        text: query.billable === "yes" ? "Billable only" : "Non-billable only",
        clear: () => set({ billable: "all" }),
      });
    }
    if (!plan && query.invoiced !== "all") {
      chips.push({
        key: "invoiced",
        name: "Invoiced",
        text: query.invoiced === "yes" ? "Invoiced" : "Not invoiced",
        clear: () => set({ invoiced: "all" }),
      });
    }
    if (entryFilters && query.type !== "work") {
      chips.push({
        key: "type",
        name: "Type",
        text: query.type === "break" ? "Breaks" : "Work and breaks",
        clear: () => set({ type: "work" }),
      });
    }
    if (entryFilters && query.description !== "") {
      chips.push({
        key: "description",
        name: "Description",
        text: `Contains “${query.description}”`,
        clear: () => {
          setText("");
          set({ description: "" });
        },
      });
    }
  }
  const active = chips.length;
  const wide = useMediaQuery("(min-width: 768px)");

  const filters = (
    <>
      {options?.users ? (
        <MultiSelectFilter
          label="Users"
          options={options.users}
          value={query.userIds}
          onChange={(userIds) => set({ userIds })}
        />
      ) : null}
      {options?.groups && options.groups.length > 0 ? (
        <MultiSelectFilter
          label="Groups"
          options={options.groups}
          value={query.groupIds}
          onChange={(groupIds) => set({ groupIds })}
        />
      ) : null}
      {peopleOnly ? null : (
        <>
          <MultiSelectFilter
            label="Clients"
            options={options?.clients ?? []}
            value={query.clientIds}
            onChange={(clientIds) => set({ clientIds })}
            none={plan ? undefined : { id: NONE_ID, name: "Without client" }}
          />
          <MultiSelectFilter
            label="Projects"
            options={(options?.projects ?? []).map((p) => ({ id: p.id, name: p.name }))}
            value={query.projectIds}
            onChange={(projectIds) => set({ projectIds })}
            none={expenses || plan ? undefined : { id: NONE_ID, name: "Without project" }}
          />
          {expenses ? (
            <MultiSelectFilter
              label="Categories"
              options={(categories ?? []).map((c) => ({ id: c.id, name: c.name }))}
              value={query.categoryIds}
              onChange={(categoryIds) => set({ categoryIds })}
            />
          ) : null}
          {expenses || plan ? null : (
            <MultiSelectFilter
              label="Tasks"
              options={options?.tasks ?? []}
              value={query.taskIds}
              onChange={(taskIds) => set({ taskIds })}
              none={{ id: NONE_ID, name: "Without task" }}
            />
          )}
          {expenses || plan ? null : (
            <MultiSelectFilter
              label="Tags"
              options={options?.tags ?? []}
              value={query.tagIds}
              onChange={(tagIds) => set({ tagIds })}
              none={{ id: NONE_ID, name: "Without tag" }}
            />
          )}
          {!expenses && !plan && query.tagIds.filter((id) => id !== NONE_ID).length > 1 ? (
            <Select
              value={query.tagMode}
              onValueChange={(v) => set({ tagMode: v === "and" ? "and" : "or" })}
            >
              <SelectTrigger size="sm" aria-label="Tag mode" className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="or">Any tag</SelectItem>
                <SelectItem value="and">All tags</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
          {plan ? null : (
            <>
              <Select
                value={query.billable}
                onValueChange={(v) =>
                  set({ billable: v === "yes" ? "yes" : v === "no" ? "no" : "all" })
                }
              >
                <SelectTrigger size="sm" aria-label="Billable" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Billable: all</SelectItem>
                  <SelectItem value="yes">Billable only</SelectItem>
                  <SelectItem value="no">Non-billable only</SelectItem>
                </SelectContent>
              </Select>
              <InvoicedSelect value={query.invoiced} onChange={(invoiced) => set({ invoiced })} />
            </>
          )}
          {expenses || plan ? null : (
            <Select
              value={query.type}
              onValueChange={(v) =>
                set({ type: v === "break" ? "break" : v === "all" ? "all" : "work" })
              }
            >
              <SelectTrigger size="sm" aria-label="Type" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="work">Work</SelectItem>
                <SelectItem value="break">Breaks</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
          )}
          {extra}
          {expenses || plan ? null : (
            <Input
              type="search"
              aria-label="Description contains"
              placeholder="Description contains…"
              className="h-8 w-48"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
        </>
      )}
    </>
  );

  const trigger = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-label={active > 0 ? `Filters, ${active} active` : "Filters"}
    >
      <SlidersHorizontalIcon />
      Filters
      {active > 0 ? (
        <span className="bg-primary text-primary-foreground min-w-5 rounded-sm px-1 text-xs font-semibold tabular-nums">
          {active}
        </span>
      ) : null}
    </Button>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <DatePresetMenu query={query} prefs={viewer} onChange={set} />
      {wide ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>{trigger}</PopoverTrigger>
          <PopoverContent
            align="start"
            aria-label="Filters"
            className="flex w-80 flex-col items-stretch gap-2 p-3 [&_button]:w-full [&_button]:max-w-none [&_button]:justify-between [&_input]:w-full"
          >
            {filters}
          </PopoverContent>
        </Popover>
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>{trigger}</SheetTrigger>
          <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription>Every change applies at once.</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col items-start gap-2 px-4 pb-6">{filters}</div>
          </SheetContent>
        </Sheet>
      )}
      {active > 0 ? (
        <ul aria-label="Active filters" className="flex min-w-0 flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <li
              key={chip.key}
              className="bg-accent text-accent-foreground flex h-8 min-w-0 items-center rounded-md pl-2.5 text-sm"
            >
              <span className="max-w-56 truncate">{chip.text}</span>
              <button
                type="button"
                aria-label={`Remove filter: ${chip.name}`}
                className="hover:bg-foreground/10 ml-1 flex size-8 shrink-0 items-center justify-center rounded-md"
                onClick={chip.clear}
              >
                <XIcon className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
