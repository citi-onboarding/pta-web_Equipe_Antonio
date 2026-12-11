/** A bar's height as a percentage of the axis, never below `floor` for a non-zero value. */
export function barPercent(value: number, axisMax: number, floor = 2): number {
  if (value <= 0 || axisMax <= 0) return 0;
  return Math.max(floor, Math.min(100, (value / axisMax) * 100));
}
