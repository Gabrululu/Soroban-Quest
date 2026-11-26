export type Difficulty = "Introducción" | "Fácil" | "Intermedia" | "Difícil" | "Jefe";

/**
 * How a quest is proven on testnet. Every type except WALLET_CONNECTED and TRANSACTION_EXISTS
 * takes a contract ID that the player's registered account must have deployed.
 * - WALLET_CONNECTED: signed challenge from a funded account.
 * - TRANSACTION_EXISTS: a payment sent from the player's account.
 * - CONTRACT_EXISTS: the contract is live.
 * - CONTRACT_CALL: the player moved tokens into and out of the contract (Horizon balance changes).
 * - ASSET_ISSUED: the ID is the Stellar Asset Contract of an asset the player issued (`asset` rules).
 * - EVENT_EMITTED: the contract emitted the events in `events` (Soroban RPC).
 * - TESTS_PASSED: the server runs the exploit suite against the contract in simulation.
 * - CUSTOM: free-form boss quests, proven by the `events` rules.
 * - MULTISIG_TRANSACTION: the proof is the hash of a transaction from a separate multisig account
 *   that the player co-signs (`multisig` rules).
 * - STORAGE_TTL: the contract instance's TTL was extended (`ttl` rules).
 * - CONTRACT_UPGRADED: the contract now runs a different WASM than it was created with and still
 *   answers (`upgrade` rules).
 * - TOKEN_SEP41: a WASM token with the SEP-41 interface (simulated) and the `events` rules
 *   (e.g. a mint and a transfer).
 * - SMART_ACCOUNT: tokens left the contract account in a call that did not go through it, so the
 *   host had to ask its `__check_auth` (a smart account authorized with its own signature scheme).
 * - BUILD_ATTESTED: the deployed WASM has a GitHub build attestation in a repo of the player's
 *   GitHub account (requires GitHub sign-in and a linked wallet).
 */
export type VerificationType =
  | "WALLET_CONNECTED"
  | "TRANSACTION_EXISTS"
  | "CONTRACT_EXISTS"
  | "CONTRACT_CALL"
  | "ASSET_ISSUED"
  | "EVENT_EMITTED"
  | "TESTS_PASSED"
  | "CUSTOM"
  | "MULTISIG_TRANSACTION"
  | "STORAGE_TTL"
  | "CONTRACT_UPGRADED"
  | "BUILD_ATTESTED"
  | "TOKEN_SEP41"
  | "SMART_ACCOUNT";

export interface EventRequirement {
  /** Accepted event names (first topic, e.g. "ticket_bought"); omit to accept any event. */
  names?: string[];
  /** Distinct addresses that must appear as the second topic across matching events. */
  minAccounts: number;
  /** Don't count the player's own address (e.g. "bought from another account"). */
  excludePlayer?: boolean;
  /**
   * Only count contract addresses deployed by the player. With `require_auth()` on that address
   * in the emitting contract, this proves one of the player's contracts called another.
   */
  deployedByPlayer?: boolean;
  /** What the player has to do, shown when the requirement isn't met. */
  label: string;
}

export interface AssetRequirement {
  /** Exact circulating supply, in whole units. */
  supply: number;
  /** Accounts that must hold the asset (the issuer doesn't count). */
  minHolders: number;
}

export interface MultisigRequirement {
  /** Signers with weight > 0 on the shared account (the player must be one of them). */
  minSigners: number;
  /** Medium threshold of the shared account, and distinct valid signatures on the transaction. */
  minThreshold: number;
}

export interface TtlRequirement {
  /** Ledgers the contract instance must still live (~5 s per ledger). */
  minLedgers: number;
}

export interface UpgradeRequirement {
  /** Read-only function simulated after the upgrade, returning a u32. */
  versionFn: string;
  minVersion: number;
}

/**
 * Optional "publish your code" bonus for contract quests: after completing the quest, the player
 * submits a GitHub repo they own, with at least `minCommits` commits of theirs, whose latest
 * releases include the exact .wasm (sha256) of the contract they deployed for the quest.
 */
export interface GithubRequirement {
  bonusXp: number;
  minCommits: number;
}

export type QuestStatus = "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED";

export type HintLevel = "Concepto" | "Orientación" | "Pseudocódigo" | "Código";

export interface Hint {
  level: HintLevel;
  title: string;
  body: string;
  code?: string;
}

export interface Objective {
  id: string;
  label: string;
}

export interface BuildStep {
  title: string;
  body?: string;
  command?: string;
  code?: string;
}

export interface Reward {
  xp: number;
  achievement?: { id: string; name: string; icon: string };
  item?: { id: string; name: string; icon: string };
}

export interface Quest {
  id: number;
  slug: string;
  title: string;
  icon: string;
  region: "lumina" | "dungeon" | "boss";
  description: string;
  story: string;
  difficulty: Difficulty;
  estimatedTime: string;
  xp: number;
  prerequisites: string[];
  objectives: Objective[];
  concepts: string[];
  build: BuildStep[];
  hints: Hint[];
  verification: {
    type: VerificationType;
    inputLabel: string;
    placeholder: string;
    helper: string;
    /** EVENT_EMITTED and CUSTOM. */
    events?: EventRequirement[];
    /** ASSET_ISSUED. */
    asset?: AssetRequirement;
    /** MULTISIG_TRANSACTION. */
    multisig?: MultisigRequirement;
    /** STORAGE_TTL. */
    ttl?: TtlRequirement;
    /** CONTRACT_UPGRADED. */
    upgrade?: UpgradeRequirement;
    /** Contract quests (WASM contracts only): bonus for the published source. */
    github?: GithubRequirement;
  };
  rewards: Reward;
  nextQuest?: string;
  comingSoon?: boolean;
}
