import { QUESTS } from "@/lib/quests/data";
import { liveStreak } from "@/lib/game/builder";
import type { LeaderboardEntry, LeaderboardSort } from "@/lib/game/leaderboard";
import { memoryIdentity } from "./identity-store";
import { questDatabase, type D1Database } from "./runtime";

/** Quest slugs that count as bosses on the leaderboard. */
const BOSS_SLUGS = QUESTS.filter((q) => q.region === "boss").map((q) => q.slug);

export type RecordOutcome = "recorded" | "already-completed" | "proof-used";

interface ProgressStore {
  completedSlugs(address: string): Promise<string[]>;
  record(address: string, slug: string, proof: string, xp: number): Promise<RecordOutcome>;
  /** Proof (contract ID…) a wallet submitted for `slug`, if it completed it. */
  proofOf(address: string, slug: string): Promise<string | undefined>;
  leaderboard(limit: number, sort: LeaderboardSort): Promise<LeaderboardEntry[]>;
}

/** Raw per-player aggregate, before streak liveness and totals. */
interface PlayerRow {
  player: string;
  github_id: number | null;
  login: string | null;
  avatar_url: string | null;
  xp: number;
  quests: number;
  bosses: number;
  last: number;
  repo_xp: number;
  activity_xp: number;
  streak: number;
  last_active_day: string | null;
  active_days: number;
  prs_merged: number;
}

function toEntry(row: PlayerRow): LeaderboardEntry {
  const linked = row.github_id !== null && row.login !== null;
  return {
    id: row.player,
    ...(linked
      ? { github: { login: row.login!, avatarUrl: row.avatar_url } }
      : { address: row.player }),
    xp: row.xp,
    quests: row.quests,
    bosses: row.bosses,
    repoXp: row.repo_xp,
    activityXp: row.activity_xp,
    total: row.xp + row.repo_xp + row.activity_xp,
    streak: liveStreak(row.streak, row.last_active_day),
    activeDays: row.active_days,
    prsMerged: row.prs_merged,
  };
}

const SORT_SQL: Record<LeaderboardSort, string> = {
  total: "(q.xp + COALESCE(r.repo_xp, 0) + COALESCE(a.bonus_xp, 0)) DESC",
  quests: "q.xp DESC",
  builders:
    "(COALESCE(r.repo_xp, 0) + COALESCE(a.bonus_xp, 0)) DESC, COALESCE(a.active_days, 0) DESC",
};

const sortValue: Record<LeaderboardSort, (e: LeaderboardEntry) => number> = {
  total: (e) => e.total,
  quests: (e) => e.xp,
  builders: (e) => e.repoXp + e.activityXp,
};

// ---------------------------------------------------------------------------
// D1 (production)
// ---------------------------------------------------------------------------

function d1Store(db: D1Database): ProgressStore {
  return {
    async completedSlugs(address) {
      const { results } = await db
        .prepare("SELECT slug FROM completions WHERE address = ?1")
        .bind(address)
        .all<{ slug: string }>();
      return results.map((r) => r.slug);
    },

    async record(address, slug, proof, xp) {
      // The primary key (address, slug) and UNIQUE (address, proof) make this atomic.
      const { meta } = await db
        .prepare(
          `INSERT INTO completions (address, slug, proof, xp, completed_at)
           VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING`,
        )
        .bind(address, slug, proof, xp, Date.now())
        .run();
      if (meta.changes === 1) return "recorded";
      const { results } = await db
        .prepare("SELECT slug FROM completions WHERE address = ?1 AND slug = ?2")
        .bind(address, slug)
        .all<{ slug: string }>();
      return results.length ? "already-completed" : "proof-used";
    },

    async proofOf(address, slug) {
      const { results } = await db
        .prepare("SELECT proof FROM completions WHERE address = ?1 AND slug = ?2")
        .bind(address, slug)
        .all<{ proof: string }>();
      return results[0]?.proof;
    },

    async leaderboard(limit, sort) {
      const bosses = BOSS_SLUGS.map((_, i) => `?${i + 2}`).join(", ");
      // A GitHub player's wallets are merged, and each quest counts once however many of their
      // wallets completed it. Unlinked wallets stay as anonymous rows.
      const { results } = await db
        .prepare(
          `WITH per_quest AS (
             SELECT COALESCE('gh:' || l.github_id, c.address) AS player,
                    MAX(l.github_id) AS github_id, c.slug,
                    MAX(c.xp) AS xp, MIN(c.completed_at) AS at
             FROM completions c LEFT JOIN wallet_links l ON l.address = c.address
             GROUP BY player, c.slug
           ), q AS (
             SELECT player, MAX(github_id) AS github_id, SUM(xp) AS xp, COUNT(*) AS quests,
                    SUM(CASE WHEN slug IN (${bosses}) THEN 1 ELSE 0 END) AS bosses,
                    MAX(at) AS last
             FROM per_quest GROUP BY player
           )
           SELECT q.player, q.github_id, u.login, u.avatar_url, q.xp, q.quests, q.bosses, q.last,
                  COALESCE(r.repo_xp, 0) AS repo_xp, COALESCE(a.bonus_xp, 0) AS activity_xp,
                  COALESCE(a.streak, 0) AS streak, a.last_active_day,
                  COALESCE(a.active_days, 0) AS active_days,
                  COALESCE(a.prs_merged, 0) AS prs_merged
           FROM q
           LEFT JOIN github_users u ON u.github_id = q.github_id
           LEFT JOIN github_activity a ON a.github_id = q.github_id
           LEFT JOIN (SELECT github_id, SUM(xp) AS repo_xp FROM repo_proofs GROUP BY github_id) r
             ON r.github_id = q.github_id
           ORDER BY ${SORT_SQL[sort]}, q.last ASC LIMIT ?1`,
        )
        .bind(limit, ...BOSS_SLUGS)
        .all<PlayerRow>();
      return results.map(toEntry);
    },
  };
}

// ---------------------------------------------------------------------------
// Memory (local dev without wrangler)
// ---------------------------------------------------------------------------

const memory = new Map<string, Map<string, { proof: string; xp: number; at: number }>>();

const memoryStore: ProgressStore = {
  async completedSlugs(address) {
    return [...(memory.get(address)?.keys() ?? [])];
  },
  async record(address, slug, proof, xp) {
    const rows = memory.get(address) ?? new Map();
    memory.set(address, rows);
    if (rows.has(slug)) return "already-completed";
    if ([...rows.values()].some((r) => r.proof === proof)) return "proof-used";
    rows.set(slug, { proof, xp, at: Date.now() });
    return "recorded";
  },
  async proofOf(address, slug) {
    return memory.get(address)?.get(slug)?.proof;
  },
  async leaderboard(limit, sort) {
    const players = new Map<string, { githubId: number | null; quests: Map<string, number> }>();
    let last = new Map<string, number>();
    for (const [address, rows] of memory) {
      const githubId = memoryIdentity.links.get(address) ?? null;
      const player = githubId !== null ? `gh:${githubId}` : address;
      const entry = players.get(player) ?? { githubId, quests: new Map() };
      players.set(player, entry);
      for (const [slug, r] of rows) {
        entry.quests.set(slug, Math.max(entry.quests.get(slug) ?? 0, r.xp));
        last.set(player, Math.max(last.get(player) ?? 0, r.at));
      }
    }
    const rows = [...players.entries()].map(([player, { githubId, quests }]) => {
      const user = githubId !== null ? memoryIdentity.users.get(githubId) : undefined;
      const activity = githubId !== null ? memoryIdentity.activity.get(githubId) : undefined;
      const repoXp = [...memoryIdentity.repoProofs.values()]
        .filter((p) => p.githubId === githubId)
        .reduce((sum, p) => sum + p.xp, 0);
      return toEntry({
        player,
        github_id: githubId,
        login: user?.login ?? null,
        avatar_url: user?.avatarUrl ?? null,
        xp: [...quests.values()].reduce((a, b) => a + b, 0),
        quests: quests.size,
        bosses: [...quests.keys()].filter((s) => BOSS_SLUGS.includes(s)).length,
        last: last.get(player) ?? 0,
        repo_xp: repoXp,
        activity_xp: activity?.bonusXp ?? 0,
        streak: activity?.streak ?? 0,
        last_active_day: activity?.lastActiveDay ?? null,
        active_days: activity?.activeDays ?? 0,
        prs_merged: activity?.prsMerged ?? 0,
      });
    });
    last = new Map(rows.map((r) => [r.id, last.get(r.id) ?? 0]));
    return rows
      .sort((a, b) => sortValue[sort](b) - sortValue[sort](a) || last.get(a.id)! - last.get(b.id)!)
      .slice(0, limit);
  },
};

export function progressStore(): ProgressStore {
  const db = questDatabase();
  return db ? d1Store(db) : memoryStore;
}
