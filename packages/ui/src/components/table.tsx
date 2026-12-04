"use client";

import * as React from "react";
import { cn } from "@timekeep/ui/lib/utils";

/**
 * `density="compact"` makes 36px rows (reports). `pinned` keeps the header row
 * at the top and the footer row at the bottom while the body scrolls: from md
 * the table is its own scroller, no taller than the window (the rules are in
 * the theme, `[data-slot="table"][data-pinned]`); on a phone it scrolls with
 * the page and nothing is pinned.
 */
function Table({
  className,
  density,
  pinned = false,
  ...props
}: React.ComponentProps<"table"> & { density?: "compact"; pinned?: boolean }) {
  return (
    <div
      data-slot="table-container"
      className={cn(
        "relative w-full overflow-x-auto",
        pinned && "md:max-h-[calc(100svh-11rem)] md:overflow-y-auto",
      )}
    >
      <table
        data-slot="table"
        data-density={density}
        data-pinned={pinned ? "" : undefined}
        className={cn("group/table w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  );
}

/**
 * The one frame a table sits in: the card fill inside a single border. The
 * table scrolls sideways inside it (its own container), so the frame clips.
 */
function TableFrame({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="table-frame"
      data-table-frame=""
      className={cn("bg-card overflow-hidden rounded-lg border", className)}
      {...props}
    />
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn("bg-muted/50 border-t font-medium [&>tr]:last:border-b-0", className)}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted border-b transition-colors",
        className,
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "text-muted-foreground h-10 whitespace-nowrap px-3 text-left align-middle text-xs font-medium group-data-[density=compact]/table:h-9 group-data-[density=compact]/table:px-2 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className,
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "h-10 whitespace-nowrap px-3 py-1.5 align-middle group-data-[density=compact]/table:h-9 group-data-[density=compact]/table:px-2 group-data-[density=compact]/table:py-0.5 [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-muted-foreground mt-4 text-sm", className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
  TableFrame,
};
