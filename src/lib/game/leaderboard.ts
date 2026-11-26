/** Leaderboard views: quest XP, GitHub builder XP, or both. */
export const LEADERBOARD_SORTS = ["total", "quests", "builders"] as const;
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number];

export interface LeaderboardEntry {
  /** Stable row key: "gh:<id>" for GitHub players, the wallet address for unlinked wallets. */
  id: string;
  /** Present when the wallet(s) are linked to a GitHub account. */
  github?: { login: string; avatarUrl: string | null };
  /** Only for unlinked wallets (GitHub players can have several). */
  address?: string;
  /** Quest XP (each quest counted once per player, whatever wallet completed it). */
  xp: number;
  quests: number;
  bosses: number;
  /** XP from published quest repos. */
  repoXp: number;
  /** XP from GitHub activity (commits in Soroban repos, merged PRs). */
  activityXp: number;
  total: number;
  /** Current streak (0 once the last active day is older than yesterday). */
  streak: number;
  activeDays: number;
  prsMerged: number;
}
