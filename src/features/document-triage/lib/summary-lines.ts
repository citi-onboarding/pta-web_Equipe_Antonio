const MAX_SUMMARY_LINES = 3;

/** The summary is at most three lines; the screen never shows more. */
export function summaryLines(summary: string) {
  return summary.split("\n").slice(0, MAX_SUMMARY_LINES).join("\n");
}
