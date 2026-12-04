/**
 * The y-axis of a chart of durations: ticks on whole hours, evenly spaced, at
 * most five of them, the last at or above the tallest bar. (The default picks
 * four even ticks and then the maximum itself, which lands anywhere.)
 */
export function hourTicks(maxSeconds: number): number[] {
  const hours = Math.max(1, Math.ceil(maxSeconds / 3600));
  const step = Math.ceil(hours / 4);
  const top = Math.ceil(hours / step) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step * 3600);
}

/** "4h" */
export const hourLabel = (seconds: number) => `${Math.round(seconds / 3600)}h`;
