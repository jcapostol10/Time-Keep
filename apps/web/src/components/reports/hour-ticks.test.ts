import { describe, expect, it } from "vitest";

import { hourLabel, hourTicks } from "./hour-ticks";

const hours = (seconds: number[]) => seconds.map((s) => s / 3600);

describe("hourTicks", () => {
  it("gives an empty chart one hour of scale", () => {
    expect(hours(hourTicks(0))).toEqual([0, 1]);
  });

  it("steps by whole hours up to the first tick at or above the tallest bar", () => {
    expect(hours(hourTicks(5.25 * 3600))).toEqual([0, 2, 4, 6]);
    expect(hours(hourTicks(4 * 3600))).toEqual([0, 1, 2, 3, 4]);
    expect(hours(hourTicks(22.2 * 3600))).toEqual([0, 6, 12, 18, 24]);
    expect(hours(hourTicks(100 * 3600))).toEqual([0, 25, 50, 75, 100]);
  });

  it("never has more than five ticks, evenly spaced", () => {
    for (let h = 0; h <= 400; h += 0.75) {
      const ticks = hourTicks(h * 3600);
      expect(ticks.length).toBeLessThanOrEqual(5);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(h * 3600);
      const gaps = new Set(ticks.slice(1).map((t, i) => t - ticks[i]!));
      expect(gaps.size).toBe(1);
    }
  });

  it("labels a tick in hours", () => {
    expect(hourLabel(7200)).toBe("2h");
  });
});
