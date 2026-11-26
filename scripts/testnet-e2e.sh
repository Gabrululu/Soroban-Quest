#!/usr/bin/env bash
# End-to-end check of the quest verifiers: builds the reference contracts in contracts/, plays
# every contract quest on testnet with throwaway identities (kept in .stellar-e2e/), then runs the
# server-side checks against the result. Usage: pnpm e2e:testnet
set -euo pipefail
log() { echo ">> $*" >&2; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HERE="$ROOT/.stellar-e2e"
CFG="$HERE/stellar-cfg"
OUT="$HERE/wasm"
mkdir -p "$OUT"
rm -rf "$CFG" # fresh identities every run, so supplies and balances start from zero
: > "$HERE/cli-errors.log"

log "building reference contracts"
(cd "$ROOT/contracts" && stellar contract build >/dev/null 2>>"$HERE/cli-errors.log")
cp "$ROOT"/contracts/target/wasm32v1-none/release/{escrow,tickets,crowdfund,beacon,relay,archive,upgradable,lumen_token,passkey_account}.wasm "$OUT/"
cp "$ROOT/contracts/target/wasm32v1-none/release/vault.wasm" "$OUT/vault_vulnerable.wasm"
(cd "$ROOT/contracts" && stellar contract build --package vault --features fixed >/dev/null 2>>"$HERE/cli-errors.log")
cp "$ROOT/contracts/target/wasm32v1-none/release/vault.wasm" "$OUT/vault_fixed.wasm"
(cd "$ROOT/contracts" && stellar contract build --package upgradable --features v2 >/dev/null 2>>"$HERE/cli-errors.log")
cp "$ROOT/contracts/target/wasm32v1-none/release/upgradable.wasm" "$OUT/upgradable_v2.wasm"
NET=(--network testnet --config-dir "$CFG")
S() { stellar "$@" "${NET[@]}" 2>>"$HERE/cli-errors.log"; }

for k in player friend1 friend2 friend3 council; do
  stellar keys generate "$k" --fund "${NET[@]}" >/dev/null 2>&1 || stellar keys fund "$k" "${NET[@]}" >/dev/null 2>&1 || true
done
P=$(stellar keys address player --config-dir "$CFG")
F1=$(stellar keys address friend1 --config-dir "$CFG")
F2=$(stellar keys address friend2 --config-dir "$CFG")
F3=$(stellar keys address friend3 --config-dir "$CFG")
C=$(stellar keys address council --config-dir "$CFG")
XLM=$(S contract id asset --asset native)
deploy() { stellar contract deploy "${NET[@]}" --wasm "$OUT/$1.wasm" --source-account player -- "${@:2}" 2>>"$HERE/cli-errors.log" | tail -1; }
call() { local id=$1 who=$2; shift 2; stellar contract invoke "${NET[@]}" --id "$id" --source-account "$who" -- "$@" >/dev/null 2>>"$HERE/cli-errors.log"; }

log "escrow"
ESCROW=$(deploy escrow --client "$P" --worker "$F1" --token "$XLM" --amount 10000000)
ESCROW_NOFLOW=$(deploy escrow --client "$P" --worker "$F1" --token "$XLM" --amount 10000000)
call "$ESCROW" player deposit
call "$ESCROW" player release

log "tickets"
TICKETS=$(deploy tickets --admin "$P" --token "$XLM" --price 10000000)
TICKETS_SELF=$(deploy tickets --admin "$P" --token "$XLM" --price 10000000)
call "$TICKETS" friend1 buy --buyer "$F1"
call "$TICKETS_SELF" player buy --buyer "$P"

log "crowdfund"
DEADLINE=$(( $(date +%s) + 86400 ))
CROWD=$(deploy crowdfund --creator "$P" --token "$XLM" --goal 20000000 --deadline "$DEADLINE")
call "$CROWD" friend1 contribute --contributor "$F1" --amount 10000000
call "$CROWD" friend2 contribute --contributor "$F2" --amount 10000000
call "$CROWD" player withdraw

log "final boss (3 distinct accounts)"
BOSS=$(deploy crowdfund --creator "$P" --token "$XLM" --goal 50000000 --deadline "$DEADLINE")
call "$BOSS" friend1 contribute --contributor "$F1" --amount 10000000
call "$BOSS" friend2 contribute --contributor "$F2" --amount 10000000
call "$BOSS" friend3 contribute --contributor "$F3" --amount 10000000

log "vaults"
VAULT_BAD=$(deploy vault_vulnerable)
VAULT_OK=$(deploy vault_fixed)
call "$VAULT_BAD" player deposit --from "$P" --amount 10
call "$VAULT_OK" player deposit --from "$P" --amount 10

log "council (multisig treasury co-signed by player and friend1)"
S tx new set-options --source-account council --signer "$P" --signer-weight 1 >/dev/null
S tx new set-options --source-account council --signer "$F1" --signer-weight 1 >/dev/null
S tx new set-options --source-account council --master-weight 0 --low-threshold 2 --med-threshold 2 --high-threshold 2 >/dev/null
# --build-only skips signing, so the hash is the one of the transaction we sign and send.
UNSIGNED=$(S tx new payment --source-account council --destination "$P" --amount 10000000 --build-only)
COUNCIL_TX=$(echo "$UNSIGNED" | stellar tx hash "${NET[@]}" 2>>"$HERE/cli-errors.log")
echo "$UNSIGNED" | S tx sign --sign-with-key player | S tx sign --sign-with-key friend1 | S tx send >/dev/null
# Negative: a plain payment from the player's own account.
SOLO_TX=$(S tx new payment --source-account player --destination "$F1" --amount 10000000 --build-only)
SOLO_HASH=$(echo "$SOLO_TX" | stellar tx hash "${NET[@]}" 2>>"$HERE/cli-errors.log")
echo "$SOLO_TX" | S tx sign --sign-with-key player | S tx send >/dev/null

log "archive (TTL)"
ARCHIVE=$(deploy archive)
ARCHIVE_SHORT=$(deploy archive)
call "$ARCHIVE" player store --key mapa --value Lumina

log "relay -> beacon (cross-contract)"
BEACON=$(deploy beacon)
BEACON_DIRECT=$(deploy beacon)
RELAY=$(deploy relay)
call "$RELAY" player relay --beacon "$BEACON"
call "$BEACON_DIRECT" player ping --from "$P"

log "upgrade v1 -> v2"
UPG=$(deploy upgradable --admin "$P")
UPG_V1=$(deploy upgradable --admin "$P")
call "$UPG" player increment
V2_HASH=$(S contract upload --wasm "$OUT/upgradable_v2.wasm" --source-account player | tail -1)
call "$UPG" player upgrade --new_wasm_hash "$V2_HASH"

log "SEP-41 token (OpenZeppelin)"
COIN=$(deploy lumen_token --owner "$P" --name Lumen --symbol LUM)
COIN_UNUSED=$(deploy lumen_token --owner "$P" --name Lumen --symbol LUM)
call "$COIN" player mint --to "$P" --amount 10000000000
call "$COIN" player transfer --from "$P" --to "$F1" --amount 2500000000

log "passkey smart account (__check_auth with a WebAuthn assertion)"
TSX=(node_modules/.bin/tsx --tsconfig "$ROOT/tsconfig.json" "$ROOT/scripts/passkey-pay.mts")
PASSKEY_PUB=$(cd "$ROOT" && "${TSX[@]}" keygen "$HERE/passkey.pem")
SMART=$(deploy passkey_account --public_key "$PASSKEY_PUB")
SMART_IDLE=$(deploy passkey_account --public_key "$PASSKEY_PUB")
call "$XLM" player transfer --from "$P" --to "$SMART" --amount 50000000
call "$XLM" player transfer --from "$P" --to "$SMART_IDLE" --amount 50000000
(cd "$ROOT" && "${TSX[@]}" pay "$HERE/passkey.pem" "$SMART" "$XLM" "$P" 10000000 \
  "$(stellar keys secret player --config-dir "$CFG")") >/dev/null 2>>"$HERE/cli-errors.log"

log "verified build (a public attested release, pinned by tag and sha256)"
# Reflector's release was built and attested by stellar-expert/soroban-build-workflow; deploying
# it from the player's account exercises the whole BUILD_ATTESTED path without creating a repo.
ATTESTED_URL="https://github.com/reflector-network/reflector-contract/releases/download/v7.1.0_reflector-pulse-contract_cli28.1.0/reflector-pulse-contract_v7.1.0.wasm"
ATTESTED_SHA="25fc306065cbb9b05461db78ec259802cb916053ba5b3ab911b0a72dd1a81439"
curl -sSfL "$ATTESTED_URL" -o "$OUT/attested.wasm"
echo "$ATTESTED_SHA  $OUT/attested.wasm" | sha256sum -c --quiet
ATTESTED=$(deploy attested)

log "asset ATLAS (supply 1000, two holders)"
S tx new change-trust --source-account friend1 --line "ATLAS:$P" >/dev/null
S tx new change-trust --source-account friend2 --line "ATLAS:$P" >/dev/null
S tx new payment --source-account player --destination "$F1" --asset "ATLAS:$P" --amount 10000000000 >/dev/null
S tx new payment --source-account friend1 --destination "$F2" --asset "ATLAS:$P" --amount 2500000000 >/dev/null
S contract asset deploy --asset "ATLAS:$P" --source-account player >/dev/null || true
ATLAS=$(S contract id asset --asset "ATLAS:$P")

cat > "$HERE/scenarios.json" <<JSON
{"player":"$P","friend1":"$F1","escrow":"$ESCROW","escrowNoFlow":"$ESCROW_NOFLOW","tickets":"$TICKETS","ticketsSelf":"$TICKETS_SELF","crowd":"$CROWD","boss":"$BOSS","vaultBad":"$VAULT_BAD","vaultOk":"$VAULT_OK","atlas":"$ATLAS","councilTx":"$COUNCIL_TX","soloTx":"$SOLO_HASH","archive":"$ARCHIVE","archiveShort":"$ARCHIVE_SHORT","beacon":"$BEACON","beaconDirect":"$BEACON_DIRECT","upgraded":"$UPG","notUpgraded":"$UPG_V1","coin":"$COIN","coinUnused":"$COIN_UNUSED","smart":"$SMART","smartIdle":"$SMART_IDLE","attested":"$ATTESTED"}
JSON

log "running server checks"
cd "$ROOT" && node_modules/.bin/tsx --tsconfig tsconfig.json scripts/check-quests.mts "$HERE/scenarios.json"
