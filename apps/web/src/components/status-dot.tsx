import { cn } from "@timekeep/ui/lib/utils";

/**
 * How a status reads everywhere: its word, with a small dot that says which
 * way it leans. Never a filled badge (those are for roles), and never amber
 * (that colour means a timer is running).
 *
 * - `on`: in effect and fine (Active, Approved, Paid, Ready): the primary.
 * - `wait`: on its way, someone has to act (Pending, Sent, Invited): a ring.
 * - `off`: not in effect (Archived, Draft, Inactive, Void, Expired): muted.
 * - `bad`: needs attention (Overdue, Rejected, Failed): the destructive red.
 */
export type StatusTone = "on" | "wait" | "off" | "bad";

const DOT: Record<StatusTone, string> = {
  on: "bg-primary",
  wait: "border-foreground/70 border",
  off: "bg-muted-foreground/50",
  bad: "bg-destructive",
};

export function StatusDot({
  tone,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tone: StatusTone }) {
  return (
    <span
      {...props}
      data-status={tone}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-sm",
        tone === "off" && "text-muted-foreground",
        className,
      )}
    >
      <span
        data-status-dot
        aria-hidden
        className={cn("size-1.5 shrink-0 rounded-full", DOT[tone])}
      />
      {children}
    </span>
  );
}

/**
 * A small word beside a name that is not a status ("Template", "Kiosk only",
 * "Every year"): muted text, no box.
 */
export function QuietLabel({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      {...props}
      className={cn("text-muted-foreground whitespace-nowrap text-xs font-normal", className)}
    />
  );
}
