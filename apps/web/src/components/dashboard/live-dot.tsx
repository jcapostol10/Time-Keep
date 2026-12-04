/**
 * Someone tracking right now on the dashboard's Team table: the live colour's
 * dot beside what they are on, in ink. One of the few places `--live` may
 * appear (see `live-token.test.ts`).
 */
export function LiveDot({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span data-tracking className="text-foreground flex min-w-0 items-center gap-2">
      <span className="bg-live size-2 shrink-0 animate-pulse rounded-full" aria-hidden />
      <span className="sr-only">{label}: </span>
      <span className="truncate">{children}</span>
    </span>
  );
}
