import { questDatabase, type D1Database } from "./runtime";

export interface GithubUser {
  id: number;
  login: string;
  avatarUrl: string | null;
  name: string | null;
}

export interface RepoProof {
  githubId: number;
  slug: string;
  repo: string;
  contractId: string;
  wasmHash: string;
  xp: number;
  verifiedAt: number;
}

export interface Activity {
  activeDays: number;
  streak: number;
  lastActiveDay: string | null;
  prsMerged: number;
  bonusXp: number;
  refreshedAt: number;
}

export type LinkOutcome = "linked" | "already-linked" | "taken";

interface IdentityStore {
  upsertUser(user: GithubUser): Promise<void>;
  user(id: number): Promise<GithubUser | undefined>;
  userByLogin(login: string): Promise<GithubUser | undefined>;
  /** Link `address` to `githubId`; a wallet already linked to someone else is never moved. */
  linkWallet(address: string, githubId: number): Promise<LinkOutcome>;
  wallets(githubId: number): Promise<string[]>;
  saveRepoProof(proof: RepoProof): Promise<void>;
  repoProofs(githubId: number): Promise<RepoProof[]>;
  saveActivity(githubId: number, activity: Activity): Promise<void>;
  activity(githubId: number): Promise<Activity | undefined>;
}

// ---------------------------------------------------------------------------
// D1 (production)
// ---------------------------------------------------------------------------

interface UserRow {
  github_id: number;
  login: string;
  avatar_url: string | null;
  name: string | null;
}

const fromUserRow = (r: UserRow): GithubUser => ({
  id: r.github_id,
  login: r.login,
  avatarUrl: r.avatar_url,
  name: r.name,
});

function d1Store(db: D1Database): IdentityStore {
  return {
    async upsertUser(user) {
      const now = Date.now();
      await db
        .prepare(
          `INSERT INTO github_users (github_id, login, avatar_url, name, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?5)
           ON CONFLICT(github_id) DO UPDATE SET
             login = excluded.login, avatar_url = excluded.avatar_url, name = excluded.name,
             updated_at = excluded.updated_at`,
        )
        .bind(user.id, user.login, user.avatarUrl, user.name, now)
        .run();
    },

    async user(id) {
      const { results } = await db
        .prepare("SELECT github_id, login, avatar_url, name FROM github_users WHERE github_id = ?1")
        .bind(id)
        .all<UserRow>();
      return results[0] && fromUserRow(results[0]);
    },

    async userByLogin(login) {
      const { results } = await db
        .prepare(
          `SELECT github_id, login, avatar_url, name FROM github_users
           WHERE login = ?1 COLLATE NOCASE ORDER BY updated_at DESC LIMIT 1`,
        )
        .bind(login)
        .all<UserRow>();
      return results[0] && fromUserRow(results[0]);
    },

    async linkWallet(address, githubId) {
      const { meta } = await db
        .prepare(
          `INSERT INTO wallet_links (address, github_id, linked_at) VALUES (?1, ?2, ?3)
           ON CONFLICT(address) DO NOTHING`,
        )
        .bind(address, githubId, Date.now())
        .run();
      if (meta.changes === 1) return "linked";
      const { results } = await db
        .prepare("SELECT github_id FROM wallet_links WHERE address = ?1")
        .bind(address)
        .all<{ github_id: number }>();
      return results[0]?.github_id === githubId ? "already-linked" : "taken";
    },

    async wallets(githubId) {
      const { results } = await db
        .prepare("SELECT address FROM wallet_links WHERE github_id = ?1 ORDER BY linked_at")
        .bind(githubId)
        .all<{ address: string }>();
      return results.map((r) => r.address);
    },

    async saveRepoProof(p) {
      await db
        .prepare(
          `INSERT INTO repo_proofs (github_id, slug, repo, contract_id, wasm_hash, xp, verified_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT(github_id, slug) DO UPDATE SET
             repo = excluded.repo, contract_id = excluded.contract_id,
             wasm_hash = excluded.wasm_hash, verified_at = excluded.verified_at`,
        )
        .bind(p.githubId, p.slug, p.repo, p.contractId, p.wasmHash, p.xp, p.verifiedAt)
        .run();
    },

    async repoProofs(githubId) {
      const { results } = await db
        .prepare(
          `SELECT github_id, slug, repo, contract_id, wasm_hash, xp, verified_at
           FROM repo_proofs WHERE github_id = ?1 ORDER BY verified_at`,
        )
        .bind(githubId)
        .all<{
          github_id: number;
          slug: string;
          repo: string;
          contract_id: string;
          wasm_hash: string;
          xp: number;
          verified_at: number;
        }>();
      return results.map((r) => ({
        githubId: r.github_id,
        slug: r.slug,
        repo: r.repo,
        contractId: r.contract_id,
        wasmHash: r.wasm_hash,
        xp: r.xp,
        verifiedAt: r.verified_at,
      }));
    },

    async saveActivity(githubId, a) {
      await db
        .prepare(
          `INSERT INTO github_activity
             (github_id, active_days, streak, last_active_day, prs_merged, bonus_xp, refreshed_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
           ON CONFLICT(github_id) DO UPDATE SET
             active_days = excluded.active_days, streak = excluded.streak,
             last_active_day = excluded.last_active_day, prs_merged = excluded.prs_merged,
             bonus_xp = excluded.bonus_xp, refreshed_at = excluded.refreshed_at`,
        )
        .bind(
          githubId,
          a.activeDays,
          a.streak,
          a.lastActiveDay,
          a.prsMerged,
          a.bonusXp,
          a.refreshedAt,
        )
        .run();
    },

    async activity(githubId) {
      const { results } = await db
        .prepare(
          `SELECT active_days, streak, last_active_day, prs_merged, bonus_xp, refreshed_at
           FROM github_activity WHERE github_id = ?1`,
        )
        .bind(githubId)
        .all<{
          active_days: number;
          streak: number;
          last_active_day: string | null;
          prs_merged: number;
          bonus_xp: number;
          refreshed_at: number;
        }>();
      const r = results[0];
      return (
        r && {
          activeDays: r.active_days,
          streak: r.streak,
          lastActiveDay: r.last_active_day,
          prsMerged: r.prs_merged,
          bonusXp: r.bonus_xp,
          refreshedAt: r.refreshed_at,
        }
      );
    },
  };
}

// ---------------------------------------------------------------------------
// Memory (local dev without wrangler); progress-store reads it for the dev leaderboard.
// ---------------------------------------------------------------------------

export const memoryIdentity = {
  users: new Map<number, GithubUser>(),
  links: new Map<string, number>(), // address -> github id
  repoProofs: new Map<string, RepoProof>(), // `${githubId}:${slug}`
  activity: new Map<number, Activity>(),
};

const memoryStore: IdentityStore = {
  async upsertUser(user) {
    memoryIdentity.users.set(user.id, user);
  },
  async user(id) {
    return memoryIdentity.users.get(id);
  },
  async userByLogin(login) {
    const needle = login.toLowerCase();
    return [...memoryIdentity.users.values()].find((u) => u.login.toLowerCase() === needle);
  },
  async linkWallet(address, githubId) {
    const current = memoryIdentity.links.get(address);
    if (current === undefined) {
      memoryIdentity.links.set(address, githubId);
      return "linked";
    }
    return current === githubId ? "already-linked" : "taken";
  },
  async wallets(githubId) {
    return [...memoryIdentity.links].filter(([, id]) => id === githubId).map(([a]) => a);
  },
  async saveRepoProof(p) {
    const key = `${p.githubId}:${p.slug}`;
    const prev = memoryIdentity.repoProofs.get(key);
    memoryIdentity.repoProofs.set(key, { ...p, xp: prev?.xp ?? p.xp });
  },
  async repoProofs(githubId) {
    return [...memoryIdentity.repoProofs.values()].filter((p) => p.githubId === githubId);
  },
  async saveActivity(githubId, a) {
    memoryIdentity.activity.set(githubId, a);
  },
  async activity(githubId) {
    return memoryIdentity.activity.get(githubId);
  },
};

export function identityStore(): IdentityStore {
  const db = questDatabase();
  return db ? d1Store(db) : memoryStore;
}
