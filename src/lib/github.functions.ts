import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BUILDER_RULES, liveStreak } from "@/lib/game/builder";
import { getQuest } from "@/lib/quests/data";
import { isValidStrKey } from "@/lib/stellar/strkey";
import { contractWasmHash, NetworkUnavailable } from "@/lib/server/chain";
import {
  commitsBy,
  fetchActivity,
  GithubUnavailable,
  oauthConfig,
  releaseWasmHashes,
  repoInfo,
} from "@/lib/server/github";
import { currentGithubId, endGithubSession } from "@/lib/server/github-session";
import {
  identityStore,
  type Activity,
  type GithubUser,
  type RepoProof,
} from "@/lib/server/identity-store";
import { progressStore } from "@/lib/server/progress-store";
import { allowVerification } from "@/lib/server/runtime";
import { hasValidWalletSession } from "@/lib/server/secret";

export interface PublicActivity {
  activeDays: number;
  streak: number;
  prsMerged: number;
  bonusXp: number;
  refreshedAt: number;
}

export interface PublicRepoProof {
  slug: string;
  repo: string;
  xp: number;
  verifiedAt: number;
}

export interface Me {
  /** False when GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET are not configured. */
  enabled: boolean;
  user?: { login: string; avatarUrl: string | null; name: string | null };
  wallets: string[];
  activity?: PublicActivity;
  repos: PublicRepoProof[];
}

export interface ActionResult {
  ok: boolean;
  message: string;
  details?: Record<string, string>;
}

const toPublicActivity = (a: Activity): PublicActivity => ({
  activeDays: a.activeDays,
  streak: liveStreak(a.streak, a.lastActiveDay),
  prsMerged: a.prsMerged,
  bonusXp: a.bonusXp,
  refreshedAt: a.refreshedAt,
});

const toPublicRepo = (p: RepoProof): PublicRepoProof => ({
  slug: p.slug,
  repo: p.repo,
  xp: p.xp,
  verifiedAt: p.verifiedAt,
});

/** Ask GitHub again when the cached activity is older than `maxAgeMs`. Never throws. */
async function refreshActivity(user: GithubUser, maxAgeMs: number): Promise<Activity | undefined> {
  const store = identityStore();
  const cached = await store.activity(user.id);
  if (cached && Date.now() - cached.refreshedAt < maxAgeMs) return cached;
  try {
    const repos = (await store.repoProofs(user.id)).map((p) => p.repo);
    const fresh = { ...(await fetchActivity(user.login, repos)), refreshedAt: Date.now() };
    await store.saveActivity(user.id, fresh);
    return fresh;
  } catch (error) {
    if (error instanceof GithubUnavailable) return cached;
    throw error;
  }
}

async function signedInUser(): Promise<GithubUser | undefined> {
  const id = await currentGithubId();
  return id === undefined ? undefined : identityStore().user(id);
}

const NOT_SIGNED_IN: ActionResult = { ok: false, message: "Inicia sesión con GitHub primero." };
const RATE_LIMITED: ActionResult = {
  ok: false,
  message: "Demasiadas solicitudes seguidas desde tu conexión. Espera un minuto.",
};

/** The signed-in GitHub player, their linked wallets, repos and (lazily refreshed) activity. */
export const getMe = createServerFn({ method: "GET" }).handler(async (): Promise<Me> => {
  const enabled = oauthConfig() !== undefined;
  const user = await signedInUser();
  if (!user) return { enabled, wallets: [], repos: [] };
  const store = identityStore();
  const [wallets, repos, activity] = await Promise.all([
    store.wallets(user.id),
    store.repoProofs(user.id),
    refreshActivity(user, BUILDER_RULES.refreshTtlMs),
  ]);
  return {
    enabled,
    user: { login: user.login, avatarUrl: user.avatarUrl, name: user.name },
    wallets,
    repos: repos.map(toPublicRepo),
    ...(activity && { activity: toPublicActivity(activity) }),
  };
});

export const signOutGithub = createServerFn({ method: "POST" }).handler(async () => {
  endGithubSession();
  return { ok: true };
});

const accountAddress = z
  .string()
  .trim()
  .regex(/^G[A-Z2-7]{55}$/)
  .refine((v) => isValidStrKey("account", v));

/** Link a wallet the player already proved (signed-challenge session token) to their GitHub. */
export const linkWallet = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z.object({ address: accountAddress, token: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }): Promise<ActionResult> => {
    const githubId = await currentGithubId();
    if (githubId === undefined) return NOT_SIGNED_IN;
    if (!(await hasValidWalletSession(data.address, data.token))) {
      return {
        ok: false,
        message: "La sesión de tu billetera no es válida. Vuelve a firmar «La llegada».",
      };
    }
    const outcome = await identityStore().linkWallet(data.address, githubId);
    if (outcome === "taken") {
      return { ok: false, message: "Esta billetera ya está vinculada a otra cuenta de GitHub." };
    }
    return {
      ok: true,
      message:
        outcome === "linked"
          ? "Billetera vinculada: sus misiones ahora suman a tu perfil de GitHub."
          : "Esta billetera ya estaba vinculada a tu cuenta.",
    };
  });

/** Manual refresh of the builder activity (at most every few minutes). */
export const refreshMyActivity = createServerFn({ method: "POST" }).handler(
  async (): Promise<ActionResult & { activity?: PublicActivity }> => {
    if (!(await allowVerification())) return RATE_LIMITED;
    const user = await signedInUser();
    if (!user) return NOT_SIGNED_IN;
    const before = await identityStore().activity(user.id);
    const activity = await refreshActivity(user, BUILDER_RULES.manualRefreshMs);
    if (!activity) {
      return { ok: false, message: "GitHub no respondió. Inténtalo de nuevo en un momento." };
    }
    const updated = activity.refreshedAt !== before?.refreshedAt;
    return {
      ok: true,
      message: updated
        ? "Actividad actualizada desde GitHub."
        : "La actividad se actualizó hace poco. Vuelve a intentarlo en unos minutos.",
      activity: toPublicActivity(activity),
    };
  },
);

const repoName = z
  .string()
  .trim()
  .transform((v) => v.replace(/^https?:\/\/github\.com\//i, "").replace(/(\.git)?\/?$/, ""))
  .pipe(
    z
      .string()
      .regex(
        /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/,
        "Escribe el repositorio como usuario/repositorio.",
      ),
  );

/**
 * "Publish your code" bonus: the repo is the player's, has their commits, and one of its latest
 * releases contains the exact WASM that runs in the contract they deployed for this quest.
 */
export const verifyQuestRepo = createServerFn({ method: "POST" })
  .validator((data: unknown) =>
    z.object({ slug: z.string().min(1).max(64), repo: repoName }).parse(data),
  )
  .handler(async ({ data }): Promise<ActionResult> => {
    if (!(await allowVerification())) return RATE_LIMITED;
    const user = await signedInUser();
    if (!user) return NOT_SIGNED_IN;
    const quest = getQuest(data.slug);
    const rules = quest?.verification.github;
    if (!quest || !rules) return { ok: false, message: "Esta misión no tiene bonus de código." };

    const ids = identityStore();
    const wallets = await ids.wallets(user.id);
    const contracts = (
      await Promise.all(wallets.map((w) => progressStore().proofOf(w, quest.slug)))
    ).filter((p): p is string => !!p && /^C[A-Z2-7]{55}$/.test(p));
    if (!contracts.length) {
      return {
        ok: false,
        message:
          "Completa primero la misión con una billetera vinculada a tu GitHub: comparamos tu código con ese contrato.",
      };
    }

    try {
      const repo = await repoInfo(data.repo);
      if (!repo) {
        return { ok: false, message: `No encontramos el repositorio público ${data.repo}.` };
      }
      if (repo.ownerId !== user.id) {
        return { ok: false, message: `${repo.fullName} no pertenece a @${user.login}.` };
      }
      const commits = await commitsBy(repo.fullName, user.login, rules.minCommits);
      if (commits < rules.minCommits) {
        return {
          ok: false,
          message: `Encontramos ${commits} commit(s) tuyos en ${repo.fullName}; se necesitan al menos ${rules.minCommits}. Revisa que el correo de tus commits esté en tu cuenta de GitHub.`,
        };
      }

      const onChain = new Map<string, string>(); // wasm hash -> contract
      for (const contractId of contracts) {
        const hash = await contractWasmHash(contractId);
        if (hash) onChain.set(hash, contractId);
      }
      if (!onChain.size) {
        return {
          ok: false,
          message: "No pudimos leer el WASM de tu contrato en la red de pruebas.",
        };
      }
      const released = await releaseWasmHashes(repo.fullName);
      const match = [...released].find(([hash]) => onChain.has(hash));
      if (!match) {
        const [hash] = onChain.keys();
        return {
          ok: false,
          message: released.size
            ? "Ningún .wasm de tus últimos releases coincide con el contrato desplegado. Publica el mismo archivo que desplegaste."
            : "El repositorio no tiene releases con un archivo .wasm. Crea un release y adjunta el .wasm que desplegaste.",
          details: { "WASM en la red": `${hash!.slice(0, 16)}…` },
        };
      }
      const [wasmHash, asset] = match;
      await ids.saveRepoProof({
        githubId: user.id,
        slug: quest.slug,
        repo: repo.fullName,
        contractId: onChain.get(wasmHash)!,
        wasmHash,
        xp: rules.bonusXp,
        verifiedAt: Date.now(),
      });
      return {
        ok: true,
        message: `Código verificado: el contrato que desplegaste es el de ${repo.fullName}. +${rules.bonusXp} XP de constructor.`,
        details: {
          Repositorio: repo.fullName,
          Release: asset,
          "SHA-256": `${wasmHash.slice(0, 16)}…`,
          Commits: commits >= 100 ? "100+" : String(commits),
        },
      };
    } catch (error) {
      if (error instanceof GithubUnavailable || error instanceof NetworkUnavailable) {
        return {
          ok: false,
          message: "GitHub o la red de pruebas no respondieron. Inténtalo de nuevo en un momento.",
        };
      }
      throw error;
    }
  });

export interface Profile {
  login: string;
  avatarUrl: string | null;
  name: string | null;
  completed: string[];
  repos: PublicRepoProof[];
  activity?: PublicActivity;
}

/**
 * Public profile of a GitHub player: quests (all linked wallets), verified repos, activity. The
 * wallet addresses themselves are not exposed here.
 */
export const getProfile = createServerFn({ method: "GET" })
  .validator((data: unknown) =>
    z.object({ login: z.string().regex(/^[A-Za-z0-9-]{1,39}$/) }).parse(data),
  )
  .handler(async ({ data }): Promise<Profile | null> => {
    const ids = identityStore();
    const user = await ids.userByLogin(data.login);
    if (!user) return null;
    const [wallets, repos, activity] = await Promise.all([
      ids.wallets(user.id),
      ids.repoProofs(user.id),
      ids.activity(user.id),
    ]);
    const completed = new Set(
      (await Promise.all(wallets.map((w) => progressStore().completedSlugs(w)))).flat(),
    );
    return {
      login: user.login,
      avatarUrl: user.avatarUrl,
      name: user.name,
      completed: [...completed],
      repos: repos.map(toPublicRepo),
      ...(activity && { activity: toPublicActivity(activity) }),
    };
  });
