import type { WeekSlot } from "./week-series";

/** The middle half of the twelve weeks before the newest, in cents. */
export type NormalBand = { lowCents: number; highCents: number };

export type BandPosition = "below" | "within" | "above";

const BAND_WEEKS = 12;

/** Inclusive linear interpolation between ordered values (spreadsheet QUARTIL.INC). */
function quantile(sorted: readonly number[], fraction: number): number {
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.min(lower + 1, sorted.length - 1);
  return sorted[lower] + (position - lower) * (sorted[upper] - sorted[lower]);
}

/**
 * The normal band of a window: first to third quartile of the twelve weeks
 * before its newest week, in whole cents. Absent when any of them has no
 * data, because a band of fewer weeks would no longer be what it says.
 */
export function normalBand(slots: readonly WeekSlot[]): NormalBand | undefined {
  const before = slots
    .slice(-1 - BAND_WEEKS, -1)
    .map((slot) => slot.totalCents);
  if (before.length < BAND_WEEKS || before.some((cents) => cents === null))
    return undefined;
  const sorted = [...(before as number[])].sort((a, b) => a - b);
  return {
    lowCents: Math.round(quantile(sorted, 0.25)),
    highCents: Math.round(quantile(sorted, 0.75)),
  };
}

/** Where a total sits against the band; its limits belong to the band. */
export function bandPosition(band: NormalBand, cents: number): BandPosition {
  if (cents < band.lowCents) return "below";
  if (cents > band.highCents) return "above";
  return "within";
}

/**
 * The band's place on a chart whose baseline is zero, as shares of `scale`.
 * The part below zero is not drawn: a negative first quartile starts the
 * strip at the baseline and it still ends at the third quartile.
 */
export function bandOnChart(
  band: NormalBand,
  scale: number,
): { bottom: number; height: number } {
  const low = Math.max(0, band.lowCents);
  const high = Math.max(0, band.highCents);
  return { bottom: low / scale, height: (high - low) / scale };
}
