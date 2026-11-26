import type { Quest } from "@/lib/quests/types";
import type { VerifyResult } from "@/lib/stellar.functions";
import { verifyTransactionSignature } from "@/lib/stellar/signature";
import {
  authorizedByCheckAuth,
  contractEvents,
  contractExists,
  contractInstanceTtl,
  contractWasmHash,
  findDeployment,
  horizonAccount,
  horizonTransaction,
  issuedAssetBySac,
  originalWasmHash,
  randomAccountAddress,
  simulateCall,
  tokenFlows,
  wasmVersionsFromStellarExpert,
  type Deployment,
} from "./chain";
import { HORIZON } from "./chain";
import { attestedRepo } from "./github";

/** GitHub account of the player, for checks that need it (BUILD_ATTESTED). */
export interface CheckContext {
  github?: { id: number; login: string };
}

const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;
const day = (iso: string | undefined) => iso?.slice(0, 19).replace("T", " ") ?? "—";
const fail = (message: string): VerifyResult => ({ ok: false, message });

// ---------------------------------------------------------------------------
// TRANSACTION_EXISTS
// ---------------------------------------------------------------------------

const PAYMENT_TYPES = new Set([
  "payment",
  "path_payment_strict_send",
  "path_payment_strict_receive",
]);

export async function checkPayment(hash: string, address: string): Promise<VerifyResult> {
  const res = await fetch(`${HORIZON}/transactions/${hash}`);
  if (res.status === 404)
    return fail("No encontramos una transacción con ese hash en la red de pruebas.");
  if (!res.ok) return fail("Horizon no respondió. Inténtalo de nuevo en un momento.");
  const tx = (await res.json()) as { successful?: boolean; ledger?: number; created_at?: string };
  if (!tx.successful) return fail("La transacción falló. Corrígela y vuelve a enviarla.");

  const opsRes = await fetch(`${HORIZON}/transactions/${hash}/operations?limit=200`);
  if (!opsRes.ok) return fail("Horizon no respondió. Inténtalo de nuevo en un momento.");
  const ops = (await opsRes.json()) as {
    _embedded?: {
      records?: {
        type: string;
        from?: string;
        to?: string;
        amount?: string;
        asset_type?: string;
        asset_code?: string;
      }[];
    };
  };
  const payment = ops._embedded?.records?.find(
    (op) => PAYMENT_TYPES.has(op.type) && op.from === address,
  );
  if (!payment) {
    return fail(
      `La transacción existe, pero no contiene un pago enviado desde tu cuenta (${short(address)}).`,
    );
  }
  return {
    ok: true,
    message: "Pago confirmado en la red de pruebas de Stellar.",
    details: {
      Monto: `${payment.amount ?? "—"} ${payment.asset_type === "native" ? "XLM" : (payment.asset_code ?? "")}`,
      Destino: payment.to ? short(payment.to) : "—",
      Registro: String(tx.ledger ?? "—"),
      Fecha: day(tx.created_at),
    },
  };
}

// ---------------------------------------------------------------------------
// Contract quests
// ---------------------------------------------------------------------------

export async function checkContractQuest(
  quest: Quest,
  contractId: string,
  address: string,
  context: CheckContext = {},
): Promise<VerifyResult> {
  const type = quest.verification.type;
  if (type === "ASSET_ISSUED") return checkAsset(quest, contractId, address);

  if (!(await contractExists(contractId))) {
    return fail(
      "No encontramos un contrato con ese ID en la red de pruebas. ¿Se completó el despliegue?",
    );
  }
  const deployment = await findDeployment(address, contractId);
  if (!deployment) {
    return fail(
      `El contrato existe, pero no lo desplegó tu cuenta (${short(address)}). Despliégalo con --source usando esa misma cuenta.`,
    );
  }
  const deployed = {
    ...(deployment.hash && { "Transacción de despliegue": `${deployment.hash.slice(0, 10)}…` }),
    Desplegado: day(deployment.createdAt),
  };

  switch (type) {
    case "CONTRACT_EXISTS":
      return {
        ok: true,
        message: "Contrato desplegado por tu cuenta en la red de pruebas de Soroban.",
        details: deployed,
      };
    case "CONTRACT_CALL":
      return checkTokenFlows(contractId, address, deployed);
    case "EVENT_EMITTED":
    case "CUSTOM":
      return checkEvents(quest, contractId, address, deployment, deployed);
    case "TESTS_PASSED":
      return checkExploitSuite(contractId, address, deployed);
    case "STORAGE_TTL":
      return checkTtl(quest, contractId, deployed);
    case "CONTRACT_UPGRADED":
      return checkUpgrade(quest, contractId, address, deployed);
    case "BUILD_ATTESTED":
      return checkAttestation(contractId, context, deployed);
    case "TOKEN_SEP41":
      return checkToken(quest, contractId, address, deployment, deployed);
    case "SMART_ACCOUNT":
      return checkSmartAccount(contractId, address, deployed);
    default:
      return fail("Esta verificación todavía no está disponible.");
  }
}

/** CONTRACT_CALL: the player (as client) funded the contract and funds left it again. */
async function checkTokenFlows(
  contractId: string,
  address: string,
  details: Record<string, string>,
): Promise<VerifyResult> {
  const flows = await tokenFlows(address, contractId);
  const missing: string[] = [];
  if (!flows.into) missing.push("un depósito desde tu cuenta hacia el contrato (deposit)");
  if (!flows.outOf) missing.push("que el contrato entregue los fondos (release o cancel)");
  if (missing.length) {
    return fail(
      `El contrato es tuyo, pero aún falta ${missing.join(" y ")}. Usa un token de Stellar (por ejemplo XLM nativo) e invoca las funciones desde tu cuenta registrada.`,
    );
  }
  return {
    ok: true,
    message: "Custodia completa: los fondos entraron al contrato y salieron con autorización.",
    details: { ...details, Depósitos: String(flows.into), Liberaciones: String(flows.outOf) },
  };
}

/** EVENT_EMITTED / CUSTOM: every `events` requirement of the quest is met on testnet. */
async function checkEvents(
  quest: Quest,
  contractId: string,
  address: string,
  deployment: Deployment,
  details: Record<string, string>,
): Promise<VerifyResult> {
  const { events, olderThanRetention } = await contractEvents(contractId, deployment);
  const missing: string[] = [];
  const counts: Record<string, string> = {};

  for (const req of quest.verification.events ?? []) {
    let accounts = new Set(
      events
        .filter((e) => !req.names || (e.name !== undefined && req.names.includes(e.name)))
        .map((e) => e.account)
        .filter((a): a is string => !!a && !(req.excludePlayer && a === address)),
    );
    if (req.deployedByPlayer) accounts = await playerContracts(accounts, address, req.minAccounts);
    counts[req.names?.join(" / ") ?? "Cuentas distintas"] = String(accounts.size);
    if (accounts.size < req.minAccounts) missing.push(req.label);
  }

  if (missing.length) {
    const history = olderThanRetention
      ? " Solo vemos los eventos de los últimos 7 días: si fueron antes, repite la interacción."
      : "";
    return fail(`El contrato es tuyo, pero todavía falta: ${missing.join("; ")}.${history}`);
  }
  return {
    ok: true,
    message: "Eventos confirmados en la red de pruebas de Soroban.",
    details: { ...details, Eventos: String(events.length), ...counts },
  };
}

/** The contract addresses in `candidates` deployed by `address`, stopping once `enough` match. */
async function playerContracts(
  candidates: Set<string>,
  address: string,
  enough: number,
): Promise<Set<string>> {
  const mine = new Set<string>();
  for (const candidate of [...candidates].filter((a) => a.startsWith("C")).slice(0, 10)) {
    if (await findDeployment(address, candidate)) mine.add(candidate);
    if (mine.size >= enough) break;
  }
  return mine;
}

/** STORAGE_TTL: the contract instance was extended well beyond the default rent. */
async function checkTtl(
  quest: Quest,
  contractId: string,
  details: Record<string, string>,
): Promise<VerifyResult> {
  const min = quest.verification.ttl?.minLedgers ?? 0;
  const ttl = await contractInstanceTtl(contractId);
  if (ttl === null) return fail("No pudimos leer la instancia del contrato en la red de pruebas.");
  const days = (ledgers: number) => `${Math.round((ledgers * 5) / 86_400)} días`;
  const info = {
    ...details,
    "Vida restante": `${ttl.toLocaleString("es")} registros (≈${days(ttl)})`,
  };
  if (ttl < min) {
    return {
      ok: false,
      message: `La instancia vive ${ttl.toLocaleString("es")} registros más (≈${days(ttl)}); extiéndela al menos a ${min.toLocaleString("es")} (≈${days(min)}) con extend_ttl o stellar contract extend.`,
      details: info,
    };
  }
  return {
    ok: true,
    message: "Alquiler pagado: la instancia de tu contrato seguirá viva.",
    details: info,
  };
}

/** CONTRACT_UPGRADED: different WASM than at creation, and the new code answers. */
async function checkUpgrade(
  quest: Quest,
  contractId: string,
  address: string,
  details: Record<string, string>,
): Promise<VerifyResult> {
  const rules = quest.verification.upgrade ?? { versionFn: "version", minVersion: 2 };
  const current = await contractWasmHash(contractId);
  if (!current) return fail("No pudimos leer el WASM actual del contrato.");
  // stellar.expert's version index only ever accepts; otherwise the deployment transaction decides.
  const versions = await wasmVersionsFromStellarExpert(contractId);
  let original = versions.length >= 2 && versions.at(-1) === current ? versions[0] : undefined;
  original ??= (await originalWasmHash(address, contractId)) ?? undefined;
  if (!original) {
    return fail(
      "No encontramos la transacción con la que tu cuenta creó el contrato en su historial reciente.",
    );
  }
  const hashes = {
    ...details,
    "WASM original": `${original.slice(0, 12)}…`,
    "WASM actual": `${current.slice(0, 12)}…`,
  };
  if (original === current) {
    return {
      ok: false,
      message:
        "El contrato todavía ejecuta el WASM con el que se creó. Sube la versión nueva (stellar contract upload) e invoca upgrade con su hash.",
      details: hashes,
    };
  }
  const version = await simulateCall(contractId, rules.versionFn, [], { source: address });
  const value = version.ok ? Number(version.value) : NaN;
  if (!(value >= rules.minVersion)) {
    return {
      ok: false,
      message: `El código cambió, pero ${rules.versionFn}() debe devolver al menos ${rules.minVersion}.`,
      details: hashes,
    };
  }
  return {
    ok: true,
    message: "Actualización confirmada: mismo contrato, mismo estado, código nuevo.",
    details: { ...hashes, Versión: String(value) },
  };
}

/** BUILD_ATTESTED: the deployed WASM was built and attested by a workflow in the player's repo. */
async function checkAttestation(
  contractId: string,
  context: CheckContext,
  details: Record<string, string>,
): Promise<VerifyResult> {
  if (!context.github) {
    return fail("Inicia sesión con GitHub y vincula esta billetera para verificar el build.");
  }
  const hash = await contractWasmHash(contractId);
  if (!hash) return fail("No pudimos leer el WASM del contrato en la red de pruebas.");
  const repo = await attestedRepo(context.github.login, context.github.id, hash);
  const info = { ...details, "SHA-256": `${hash.slice(0, 16)}…` };
  if (!repo) {
    return {
      ok: false,
      message: `No hay una atestación de GitHub para este WASM en los repositorios de @${context.github.login}. Despliega el .wasm que publicó el workflow de release, no uno compilado en tu máquina.`,
      details: info,
    };
  }
  return {
    ok: true,
    message: `Build verificado: GitHub Actions compiló y atestó en ${repo} el WASM que desplegaste.`,
    details: { ...info, Repositorio: repo },
  };
}

/**
 * TOKEN_SEP41: a WASM contract (not a Stellar Asset Contract) that answers the SEP-41 interface,
 * then the quest's `events` rules (mint, transfer…).
 */
async function checkToken(
  quest: Quest,
  contractId: string,
  address: string,
  deployment: Deployment,
  details: Record<string, string>,
): Promise<VerifyResult> {
  if (!(await contractWasmHash(contractId))) {
    return fail(
      "Ese contrato no es un WASM tuyo (¿es el contrato de un activo clásico?). Despliega tu propio token.",
    );
  }
  const source = { source: address };
  const [name, symbol, decimals, balance, allowance] = await Promise.all([
    simulateCall(contractId, "name", [], source),
    simulateCall(contractId, "symbol", [], source),
    simulateCall(contractId, "decimals", [], source),
    simulateCall(contractId, "balance", [{ address }], source),
    simulateCall(
      contractId,
      "allowance",
      [{ address }, { address: randomAccountAddress() }],
      source,
    ),
  ]);
  const missing = [
    [name, "name() -> String", (v: unknown) => typeof v === "string"],
    [symbol, "symbol() -> String", (v: unknown) => typeof v === "string"],
    [decimals, "decimals() -> u32", (v: unknown) => typeof v === "number"],
    [balance, "balance(id) -> i128", (v: unknown) => typeof v === "bigint"],
    [allowance, "allowance(from, spender) -> i128", (v: unknown) => typeof v === "bigint"],
  ]
    .filter(([r, , ok]) => {
      const outcome = r as Awaited<ReturnType<typeof simulateCall>>;
      return !outcome.ok || !(ok as (v: unknown) => boolean)(outcome.value);
    })
    .map(([, label]) => label as string);
  if (missing.length) {
    return fail(`Tu contrato no cumple la interfaz SEP-41: falta ${missing.join(", ")}.`);
  }
  const info = {
    ...details,
    Token: `${String(name.ok && name.value)} (${String(symbol.ok && symbol.value)})`,
    Decimales: String(decimals.ok && decimals.value),
  };
  const events = await checkEvents(quest, contractId, address, deployment, info);
  return events.ok
    ? { ...events, message: "Token SEP-41 en circulación: emitido y transferido." }
    : events;
}

/** SMART_ACCOUNT: the contract account authorized spending its tokens through `__check_auth`. */
async function checkSmartAccount(
  contractId: string,
  address: string,
  details: Record<string, string>,
): Promise<VerifyResult> {
  const tx = await authorizedByCheckAuth(address, contractId);
  if (!tx) {
    return fail(
      "Todavía no vemos que tu cuenta inteligente haya autorizado un pago. Envía tokens a su dirección y luego, desde tu cuenta, invoca transfer del token con from = tu cuenta inteligente y su firma de passkey.",
    );
  }
  return {
    ok: true,
    message:
      "Tu cuenta inteligente autorizó un pago con su propia firma: el protocolo llamó a __check_auth.",
    details: { ...details, Transacción: `${tx.slice(0, 10)}…` },
  };
}

// ---------------------------------------------------------------------------
// MULTISIG_TRANSACTION
// ---------------------------------------------------------------------------

/**
 * A transaction from a separate shared account with several signers, co-signed by the player:
 * every signature is checked against the account's signers over the transaction hash.
 */
export async function checkMultisig(
  quest: Quest,
  hash: string,
  address: string,
): Promise<VerifyResult> {
  const rules = quest.verification.multisig ?? { minSigners: 2, minThreshold: 2 };
  const tx = await horizonTransaction(hash);
  if (!tx) return fail("No encontramos una transacción con ese hash en la red de pruebas.");
  if (!tx.successful) return fail("La transacción falló. Corrígela y vuelve a enviarla.");
  const shared = tx.source_account;
  if (shared === address) {
    return fail(
      "La transacción sale de tu cuenta principal. Usa una cuenta compartida aparte: si tu cuenta principal exige varias firmas, no podrás desplegar sola en las siguientes misiones.",
    );
  }
  const account = await horizonAccount(shared);
  if (!account) return fail("La cuenta compartida ya no existe en la red de pruebas.");
  const signers = account.signers.filter((s) => s.weight > 0 && s.type === "ed25519_public_key");
  const details = {
    "Cuenta compartida": short(shared),
    Firmantes: String(signers.length),
    "Umbral medio": String(account.thresholds.med_threshold),
  };
  if (!signers.some((s) => s.key === address)) {
    return {
      ok: false,
      message: `Tu cuenta (${short(address)}) no es firmante de ${short(shared)}.`,
      details,
    };
  }
  if (signers.length < rules.minSigners || account.thresholds.med_threshold < rules.minThreshold) {
    return {
      ok: false,
      message: `La cuenta compartida necesita al menos ${rules.minSigners} firmantes y umbral medio ${rules.minThreshold} (ahora: ${signers.length} y ${account.thresholds.med_threshold}).`,
      details,
    };
  }
  const signedBy = new Set<string>();
  for (const signature of tx.signatures.slice(0, 20)) {
    for (const signer of signers) {
      if (
        !signedBy.has(signer.key) &&
        (await verifyTransactionSignature(signer.key, hash, signature))
      ) {
        signedBy.add(signer.key);
        break;
      }
    }
  }
  if (!signedBy.has(address) || signedBy.size < rules.minThreshold) {
    return {
      ok: false,
      message: `La transacción debe llevar al menos ${rules.minThreshold} firmas de firmantes distintos, una de ellas tuya (tiene ${signedBy.size}).`,
      details,
    };
  }
  return {
    ok: true,
    message:
      "Consejo reunido: la cuenta compartida solo se movió con varias firmas, y una era tuya.",
    details: { ...details, "Firmas válidas": String(signedBy.size), Fecha: day(tx.created_at) },
  };
}

/**
 * TESTS_PASSED (security dungeon): replay the vault exploits against the player's fixed contract
 * in simulation. The vulnerable vault lets anyone withdraw anyone's balance, overdraw, and
 * withdraw negative amounts; a fixed vault must reject all three and still serve its owner.
 */
async function checkExploitSuite(
  contractId: string,
  address: string,
  details: Record<string, string>,
): Promise<VerifyResult> {
  const owner = { address };
  const attacker = { address: randomAccountAddress() };
  const amount = (n: bigint) => ({ i128: n });

  const balance = await simulateCall(contractId, "balance", [owner], { source: address });
  if (!balance.ok || typeof balance.value !== "bigint") {
    return fail("Tu contrato no expone balance(of: Address) -> i128 como la bóveda original.");
  }
  if (balance.value < 1n) {
    return fail(
      "Deposita al menos 1 unidad desde tu cuenta en tu bóveda corregida (deposit) para que podamos lanzar los ataques contra tu propio saldo.",
    );
  }

  const tests: [string, () => Promise<boolean>, string][] = [
    [
      "La cuenta titular puede retirar",
      async () =>
        (await simulateCall(contractId, "withdraw", [owner, amount(1n)], { source: address })).ok,
      "withdraw ya no funciona ni siquiera para la cuenta titular de los fondos.",
    ],
    [
      "Retiro sin firma de la víctima",
      async () => {
        const r = await simulateCall(contractId, "withdraw", [owner, amount(1n)], {
          authMode: "enforce",
        });
        return !r.ok && /auth/i.test(r.error);
      },
      "un atacante todavía puede retirar el saldo de otra cuenta sin su firma (falta require_auth).",
    ],
    [
      "Retiro mayor al saldo",
      async () =>
        !(await simulateCall(contractId, "withdraw", [attacker, amount(1n)], { source: address }))
          .ok,
      "todavía se puede retirar más de lo depositado y dejar el saldo en negativo.",
    ],
    [
      "Monto negativo",
      async () =>
        !(await simulateCall(contractId, "withdraw", [attacker, amount(-1n)], { source: address }))
          .ok,
      "un monto negativo todavía aumenta el saldo del atacante.",
    ],
  ];

  const results: Record<string, string> = {};
  for (const [name, run, problem] of tests) {
    const passed = await run();
    results[name] = passed ? "✔" : "✘";
    if (!passed) {
      return {
        ok: false,
        message: `Prueba fallida: ${problem}`,
        details: { ...details, ...results },
      };
    }
  }
  return {
    ok: true,
    message: "Tu bóveda resistió los tres ataques y sigue sirviendo a su titular.",
    details: { ...details, ...results },
  };
}

/** ASSET_ISSUED: `contractId` is the deployed SAC of an asset the player issued, with its supply spread. */
async function checkAsset(
  quest: Quest,
  contractId: string,
  address: string,
): Promise<VerifyResult> {
  const rules = quest.verification.asset ?? { supply: 0, minHolders: 1 };
  const asset = await issuedAssetBySac(address, contractId);
  if (!asset) {
    return fail(
      `Ese ID no corresponde al Stellar Asset Contract de un activo emitido por tu cuenta (${short(address)}). Calcúlalo con stellar contract id asset --asset CODIGO:${short(address)}.`,
    );
  }
  if (!(await contractExists(contractId))) {
    return fail(
      `El activo ${asset.code} existe, pero su contrato no está desplegado: stellar contract asset deploy --asset ${asset.code}:<tu cuenta> --source builder --network testnet`,
    );
  }
  const details = {
    Activo: asset.code,
    Suministro: asset.supply.toLocaleString("es"),
    Titulares: String(asset.holders),
  };
  if (Math.abs(asset.supply - rules.supply) > 1e-7) {
    return {
      ok: false,
      message: `El suministro en circulación de ${asset.code} es ${asset.supply.toLocaleString("es")}; debe ser exactamente ${rules.supply.toLocaleString("es")}.`,
      details,
    };
  }
  if (asset.holders < rules.minHolders) {
    return {
      ok: false,
      message: `${asset.code} está en ${asset.holders} cuenta(s); transfiere una fracción para que lo tengan al menos ${rules.minHolders}.`,
      details,
    };
  }
  return { ok: true, message: `Activo ${asset.code} tokenizado y repartido.`, details };
}
