/**
 * GitHub API client for the Worker: OAuth sign-in, repo checks for quest submissions and builder
 * activity. Responses are kept small (per_page, GraphQL field selection) to stay within the
 * Worker CPU budget. Server reads use GITHUB_TOKEN (5 000 req/h); user tokens are never stored.
 */
import { BUILDER_RULES, scoreActivity } from "@/lib/game/builder";
import { envVar } from "./runtime";

const API = "https://api.github.com";

/** GitHub did not answer or rate-limited us; callers turn this into a "try again" message. */
export class GithubUnavailable extends Error {}

function headers(token = envVar("GITHUB_TOKEN")): Record<string, string> {
  return {
    accept: "application/vnd.github+json",
    "user-agent": "soroban-quest",
    "x-github-api-version": "2022-11-28",
    ...(token && { authorization: `Bearer ${token}` }),
  };
}

async function rest<T>(path: string, token?: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      headers: headers(token),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new GithubUnavailable("GitHub no respondió");
  }
  if (res.status === 404 || res.status === 409 /* empty repo */) return null;
  if (!res.ok) throw new GithubUnavailable(`GitHub ${res.status}`);
  return (await res.json()) as T;
}

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const token = envVar("GITHUB_TOKEN");
  if (!token) throw new GithubUnavailable("Falta GITHUB_TOKEN para consultar la actividad.");
  let res: Response;
  try {
    res = await fetch(`${API}/graphql`, {
      method: "POST",
      headers: { ...headers(token), "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new GithubUnavailable("GitHub no respondió");
  }
  if (!res.ok) throw new GithubUnavailable(`GitHub GraphQL ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!body.data) throw new GithubUnavailable(body.errors?.[0]?.message ?? "GraphQL sin datos");
  return body.data;
}

// ---------------------------------------------------------------------------
// OAuth
// ---------------------------------------------------------------------------

export function oauthConfig() {
  const clientId = envVar("GITHUB_CLIENT_ID");
  const clientSecret = envVar("GITHUB_CLIENT_SECRET");
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}

/** No scope: the public profile is all we need. */
export function authorizeUrl(clientId: string, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
    allow_signup: "true",
  });
  return `https://github.com/login/oauth/authorize?${params}`;
}

export interface GithubProfile {
  id: number;
  login: string;
  avatarUrl: string | null;
  name: string | null;
}

/** Exchange the OAuth code and read the profile. The access token is discarded afterwards. */
export async function profileFromCode(
  code: string,
  redirectUri: string,
): Promise<GithubProfile | null> {
  const config = oauthConfig();
  if (!config) return null;
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new GithubUnavailable(`GitHub OAuth ${res.status}`);
  const { access_token } = (await res.json()) as { access_token?: string };
  if (!access_token) return null;
  const user = await rest<{ id: number; login: string; avatar_url?: string; name?: string | null }>(
    "/user",
    access_token,
  );
  return user
    ? {
        id: user.id,
        login: user.login,
        avatarUrl: user.avatar_url ?? null,
        name: user.name ?? null,
      }
    : null;
}

// ---------------------------------------------------------------------------
// Quest repos
// ---------------------------------------------------------------------------

export interface RepoInfo {
  fullName: string;
  ownerId: number;
  fork: boolean;
  htmlUrl: string;
}

export async function repoInfo(fullName: string): Promise<RepoInfo | null> {
  const repo = await rest<{
    full_name: string;
    owner: { id: number };
    fork: boolean;
    html_url: string;
  }>(`/repos/${fullName}`);
  return repo
    ? { fullName: repo.full_name, ownerId: repo.owner.id, fork: repo.fork, htmlUrl: repo.html_url }
    : null;
}

/** Commits authored by `login` in the repo, counting up to `max`. */
export async function commitsBy(fullName: string, login: string, max: number): Promise<number> {
  const commits = await rest<unknown[]>(
    `/repos/${fullName}/commits?author=${encodeURIComponent(login)}&per_page=${Math.min(max, 100)}`,
  );
  return commits?.length ?? 0;
}

const MAX_WASM_BYTES = 2 * 1024 * 1024;
const MAX_DOWNLOADS = 4;

const toHex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * sha256 of every .wasm attached to the repo's latest releases. GitHub publishes a `digest` for
 * release assets; older assets without one are downloaded (small, and hashed natively).
 */
export async function releaseWasmHashes(fullName: string): Promise<Map<string, string>> {
  const releases = await rest<
    {
      tag_name: string;
      assets: {
        name: string;
        size: number;
        digest?: string | null;
        browser_download_url: string;
      }[];
    }[]
  >(`/repos/${fullName}/releases?per_page=5`);
  const hashes = new Map<string, string>(); // hash -> "tag/asset"
  let downloads = 0;
  for (const release of releases ?? []) {
    for (const asset of release.assets) {
      if (!asset.name.endsWith(".wasm")) continue;
      const label = `${release.tag_name}/${asset.name}`;
      const digest = asset.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1];
      if (digest) {
        hashes.set(digest, label);
        continue;
      }
      if (asset.size > MAX_WASM_BYTES || downloads >= MAX_DOWNLOADS) continue;
      downloads++;
      const res = await fetch(asset.browser_download_url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) continue;
      hashes.set(toHex(await crypto.subtle.digest("SHA-256", await res.arrayBuffer())), label);
    }
  }
  return hashes;
}

/**
 * Repo owned by `ownerId` holding a GitHub artifact attestation (build provenance) for the
 * `sha256` digest, e.g. from stellar-expert/soroban-build-workflow; null when there is none.
 */
export async function attestedRepo(
  login: string,
  ownerId: number,
  sha256: string,
): Promise<string | null> {
  const body = await rest<{ attestations?: { repository_id: number }[] }>(
    `/users/${encodeURIComponent(login)}/attestations/sha256:${sha256}?per_page=10`,
  );
  const ids = [...new Set((body?.attestations ?? []).map((a) => a.repository_id))].slice(0, 5);
  for (const id of ids) {
    const repo = await rest<{ full_name: string; owner: { id: number } }>(`/repositories/${id}`);
    if (repo?.owner.id === ownerId) return repo.full_name;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Builder activity
// ---------------------------------------------------------------------------

const ACTIVITY_QUERY = `
query($login: String!, $prs: String!) {
  user(login: $login) {
    contributionsCollection {
      commitContributionsByRepository(maxRepositories: 25) {
        repository {
          nameWithOwner
          cargo: object(expression: "HEAD:Cargo.toml") { ... on Blob { text } }
        }
        contributions(first: 100) { nodes { occurredAt } }
      }
    }
  }
  search(query: $prs, type: ISSUE, first: 1) { issueCount }
}`;

interface ActivityData {
  user: {
    contributionsCollection: {
      commitContributionsByRepository: {
        repository: { nameWithOwner: string; cargo: { text?: string } | null };
        contributions: { nodes: { occurredAt: string }[] };
      }[];
    };
  } | null;
  search: { issueCount: number };
}

/**
 * Days (last year) with commits in Soroban repos — a root Cargo.toml depending on soroban-sdk,
 * or a repo already verified for a quest — plus PRs merged into the Stellar organizations.
 */
export async function fetchActivity(login: string, questRepos: string[]) {
  const prs = `author:${login} is:pr is:merged ${BUILDER_RULES.prOrgs.map((o) => `org:${o}`).join(" ")}`;
  const data = await graphql<ActivityData>(ACTIVITY_QUERY, { login, prs });
  const known = new Set(questRepos.map((r) => r.toLowerCase()));
  const days = new Set<string>();
  const repos: string[] = [];
  for (const entry of data.user?.contributionsCollection.commitContributionsByRepository ?? []) {
    const name = entry.repository.nameWithOwner;
    const soroban =
      known.has(name.toLowerCase()) || /soroban-sdk/.test(entry.repository.cargo?.text ?? "");
    if (!soroban) continue;
    repos.push(name);
    for (const node of entry.contributions.nodes) days.add(node.occurredAt.slice(0, 10));
  }
  return { ...scoreActivity(days, data.search.issueCount), repos };
}
