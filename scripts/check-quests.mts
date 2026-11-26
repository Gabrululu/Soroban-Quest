import { readFileSync } from "node:fs";
import { getQuest } from "@/lib/quests/data";
import { checkContractQuest, checkMultisig, type CheckContext } from "@/lib/server/quest-checks";

// Runs each contract quest check against the scenarios built by scripts/testnet-e2e.sh.
const s = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
// The attested release belongs to the reflector-network organization: act as that account.
const org = (await (await fetch("https://api.github.com/orgs/reflector-network")).json()) as {
  id: number;
};
const attestedOwner: CheckContext = { github: { id: org.id, login: "reflector-network" } };

const cases: [string, string, boolean, CheckContext?][] = [
  ["first-contract", s.escrow, true],
  ["the-freelancer", s.escrow, true],
  ["the-freelancer", s.escrowNoFlow, false],
  ["mini-boss", s.tickets, true],
  ["mini-boss", s.ticketsSelf, false],
  ["asset-forge", s.atlas, true],
  ["asset-forge", s.escrow, false],
  ["fund-the-impossible", s.crowd, true],
  ["fund-the-impossible", s.boss, false],
  ["security-dungeon", s.vaultOk, true],
  ["security-dungeon", s.vaultBad, false],
  ["final-boss", s.boss, true],
  ["final-boss", s.crowd, false],
  ["the-council", s.councilTx, true],
  ["the-council", s.soloTx, false],
  ["the-archive", s.archive, true],
  ["the-archive", s.archiveShort, false],
  ["the-relay", s.beacon, true],
  ["the-relay", s.beaconDirect, false],
  ["the-upgrade", s.upgraded, true],
  ["the-upgrade", s.notUpgraded, false],
  ["your-own-coin", s.coin, true],
  ["your-own-coin", s.coinUnused, false],
  ["your-own-coin", s.atlas, false], // a Stellar Asset Contract is not the player's own token
  ["passkey-account", s.smart, true],
  ["passkey-account", s.smartIdle, false],
  ["verified-build", s.attested, true, attestedOwner],
  ["verified-build", s.escrow, false, attestedOwner], // built locally: no attestation
  ["verified-build", s.attested, false], // no GitHub session
];
let bad = 0;
for (const [slug, id, expected, context] of cases) {
  const t = Date.now();
  const quest = getQuest(slug)!;
  const r =
    quest.verification.type === "MULTISIG_TRANSACTION"
      ? await checkMultisig(quest, id, s.player)
      : await checkContractQuest(quest, id, s.player, context);
  const pass = r.ok === expected;
  if (!pass) bad++;
  console.log(
    `${pass ? "PASS" : "FAIL"} ${slug.padEnd(20)} expected=${expected} got=${r.ok} (${Date.now() - t}ms) :: ${r.message}`,
  );
  if (r.details) console.log("      ", JSON.stringify(r.details));
}
console.log(bad ? `${bad} unexpected` : "all as expected");

if (bad) process.exit(1);
