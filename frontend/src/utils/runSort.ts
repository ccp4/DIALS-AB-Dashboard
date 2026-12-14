/**
 * Orderings offered for run pickers. `/runs` returns runs newest first (by the
 * mtime of each run's `datasets.txt` marker), so "newest" keeps that order and
 * "name" re-sorts it — naturally, so `inflate-2700` comes before
 * `inflate-10000`.
 */
export type RunSort = "name" | "newest";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function sortRuns(runs: string[], sort: RunSort): string[] {
  return sort === "newest" ? runs : [...runs].sort(collator.compare);
}
