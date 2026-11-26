-- GitHub identities. The leaderboard ranks GitHub accounts; wallets stay the on-chain proof and
-- are linked to one GitHub account each (a signed wallet session is required to link).
CREATE TABLE IF NOT EXISTS github_users (
  github_id INTEGER PRIMARY KEY,
  login TEXT NOT NULL,
  avatar_url TEXT,
  name TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Logins can be renamed and reused, so lookups by login pick the most recently updated row.
CREATE INDEX IF NOT EXISTS github_users_login ON github_users (login COLLATE NOCASE);

-- One wallet belongs to one GitHub account; a GitHub account can link several wallets.
CREATE TABLE IF NOT EXISTS wallet_links (
  address TEXT PRIMARY KEY,
  github_id INTEGER NOT NULL,
  linked_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS wallet_links_github_id ON wallet_links (github_id);

-- Bonus for publishing a quest's code: a repo owned by the player, with their commits, whose
-- release contains the exact WASM (sha256) of the contract they deployed for that quest.
CREATE TABLE IF NOT EXISTS repo_proofs (
  github_id INTEGER NOT NULL,
  slug TEXT NOT NULL,
  repo TEXT NOT NULL,
  contract_id TEXT NOT NULL,
  wasm_hash TEXT NOT NULL,
  xp INTEGER NOT NULL,
  verified_at INTEGER NOT NULL,
  PRIMARY KEY (github_id, slug)
);

-- Builder activity from GitHub (commits in Soroban repos, merged PRs to stellar/*), refreshed
-- lazily with a TTL so the leaderboard only reads D1.
CREATE TABLE IF NOT EXISTS github_activity (
  github_id INTEGER PRIMARY KEY,
  active_days INTEGER NOT NULL,
  streak INTEGER NOT NULL,
  last_active_day TEXT,
  prs_merged INTEGER NOT NULL,
  bonus_xp INTEGER NOT NULL,
  refreshed_at INTEGER NOT NULL
);
