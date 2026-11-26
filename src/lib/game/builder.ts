/**
 * Builder XP from GitHub activity. Shared by the server (scoring) and the UI (explaining it), so
 * the rules shown to players are the rules applied.
 */
export const BUILDER_RULES = {
  /** XP per day with commits in a Soroban repo. */
  xpPerActiveDay: 5,
  /** Active days that count per ISO week: steady work beats bursts of commits. */
  maxDaysPerWeek: 3,
  /** XP per pull request merged into a repo of the `stellar` organization. */
  xpPerMergedPr: 50,
  maxMergedPrs: 10,
  /** Organizations whose merged PRs count. */
  prOrgs: ["stellar"],
  /** How long cached activity is reused before asking GitHub again. */
  refreshTtlMs: 6 * 60 * 60_000,
  /** Minimum time between manual refreshes. */
  manualRefreshMs: 10 * 60_000,
} as const;

/** UTC day (YYYY-MM-DD) `offset` days from now. */
export function utcDay(offset = 0, now = Date.now()): string {
  return new Date(now + offset * 86_400_000).toISOString().slice(0, 10);
}

/** A stored streak only counts while its last active day is today or yesterday (UTC). */
export function liveStreak(streak: number, lastActiveDay: string | null | undefined): number {
  if (!lastActiveDay) return 0;
  return lastActiveDay >= utcDay(-1) ? streak : 0;
}

/** Score a set of active days (YYYY-MM-DD) and a merged-PR count. */
export function scoreActivity(days: Iterable<string>, mergedPrs: number) {
  const sorted = [...new Set(days)].sort();
  const perWeek = new Map<number, number>();
  for (const day of sorted) {
    // Days since the epoch (a Thursday) shifted so weeks start on Monday.
    const week = Math.floor((Date.parse(`${day}T00:00:00Z`) / 86_400_000 + 3) / 7);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const countedDays = [...perWeek.values()].reduce(
    (sum, n) => sum + Math.min(n, BUILDER_RULES.maxDaysPerWeek),
    0,
  );

  // Streak: consecutive days ending on the most recent active day.
  let streak = 0;
  const last = sorted.at(-1);
  if (last) {
    const set = new Set(sorted);
    let t = Date.parse(`${last}T00:00:00Z`);
    while (set.has(new Date(t).toISOString().slice(0, 10))) {
      streak++;
      t -= 86_400_000;
    }
  }

  const prs = Math.min(mergedPrs, BUILDER_RULES.maxMergedPrs);
  return {
    activeDays: sorted.length,
    streak,
    lastActiveDay: last ?? null,
    prsMerged: mergedPrs,
    bonusXp: countedDays * BUILDER_RULES.xpPerActiveDay + prs * BUILDER_RULES.xpPerMergedPr,
  };
}
