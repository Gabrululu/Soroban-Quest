/**
 * e2e helper for the passkey smart-account quest (dev only; the Worker never imports the SDK).
 *
 *   tsx scripts/passkey-pay.mts keygen <key.pem>
 *     -> prints the uncompressed P-256 public key (hex, 65 bytes) for the account constructor
 *   tsx scripts/passkey-pay.mts pay <key.pem> <smart account C…> <token C…> <to G…> <amount> <payer S…>
 *     -> sends token.transfer(from = smart account) authorized by a WebAuthn-style assertion and
 *        prints the transaction hash
 *
 * The assertion is built like a browser passkey builds it (authenticatorData, clientDataJSON
 * with the authorization payload as challenge, ECDSA P-256 over
 * authenticatorData || sha256(clientDataJSON)), only with a software key.
 *
 * The SDK is only used to build XDR. RPC and Horizon are called directly: the SDK's RPC client
 * parses ledger headers and can lag behind the network's protocol.
 */
import { createHash, createPrivateKey, generateKeyPairSync, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  Account,
  Address,
  Keypair,
  Networks,
  Operation,
  TransactionBuilder,
  hash,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
const HORIZON_URL = "https://horizon-testnet.stellar.org";
const P256_N = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
const sha256 = (data: Buffer) => createHash("sha256").update(data).digest();

async function call<T>(method: string, params?: unknown): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: T; error?: unknown };
  if (!body.result) throw new Error(`${method}: ${JSON.stringify(body.error ?? body)}`);
  return body.result;
}

interface Simulation {
  error?: string;
  results?: { auth?: string[] }[];
  transactionData?: string;
  minResourceFee?: string;
}

function keygen(keyFile: string) {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  writeFileSync(keyFile, privateKey.export({ type: "pkcs8", format: "pem" }));
  const jwk = publicKey.export({ format: "jwk" });
  const xy = Buffer.concat([Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]);
  console.log(Buffer.concat([Buffer.from([4]), xy]).toString("hex"));
}

/** WebAuthn assertion over `payload`, encoded as the contract's `Signature` struct. */
function passkeySignature(keyFile: string, payload: Buffer): xdr.ScVal {
  const key = createPrivateKey(readFileSync(keyFile));
  const authenticatorData = Buffer.concat([
    sha256(Buffer.from("localhost")), // rpIdHash
    Buffer.from([0x05]), // flags: user present + user verified
    Buffer.alloc(4), // signCount
  ]);
  const clientDataJson = Buffer.from(
    JSON.stringify({
      type: "webauthn.get",
      challenge: payload.toString("base64url"),
      origin: "http://localhost",
    }),
  );
  const rs = sign("sha256", Buffer.concat([authenticatorData, sha256(clientDataJson)]), {
    key,
    dsaEncoding: "ieee-p1363",
  });
  // Soroban only accepts low-S signatures.
  let s = BigInt(`0x${rs.subarray(32).toString("hex")}`);
  if (s > P256_N / 2n) s = P256_N - s;
  const signature = Buffer.concat([
    rs.subarray(0, 32),
    Buffer.from(s.toString(16).padStart(64, "0"), "hex"),
  ]);
  // #[contracttype] struct -> ScMap with symbol keys in alphabetical order.
  const field = (name: string, bytes: Buffer) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(name), val: xdr.ScVal.scvBytes(bytes) });
  return xdr.ScVal.scvMap([
    field("authenticator_data", authenticatorData),
    field("client_data_json", clientDataJson),
    field("signature", signature),
  ]);
}

async function pay(
  keyFile: string,
  account: string,
  token: string,
  to: string,
  amount: string,
  payerSecret: string,
) {
  const payer = Keypair.fromSecret(payerSecret);

  const build = async (
    auth?: xdr.SorobanAuthorizationEntry[],
    resources?: { data: string; fee: string },
  ) => {
    const { sequence } = (await (
      await fetch(`${HORIZON_URL}/accounts/${payer.publicKey()}`)
    ).json()) as { sequence: string };
    const builder = new TransactionBuilder(new Account(payer.publicKey(), sequence), {
      fee: resources ? String(100_000 + Number(resources.fee)) : "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(
        Operation.invokeContractFunction({
          contract: token,
          function: "transfer",
          args: [
            new Address(account).toScVal(),
            new Address(to).toScVal(),
            nativeToScVal(BigInt(amount), { type: "i128" }),
          ],
          ...(auth && { auth }),
        }),
      )
      .setTimeout(60);
    if (resources) builder.setSorobanData(resources.data);
    return builder.build();
  };
  const simulate = async (tx: Awaited<ReturnType<typeof build>>) => {
    const sim = await call<Simulation>("simulateTransaction", { transaction: tx.toXDR() });
    if (sim.error) throw new Error(`simulación: ${sim.error}`);
    return sim;
  };

  // 1. Simulate to learn which authorization the smart account must sign. SDK 17 XDR values are
  //    immutable: fields are properties, and changing one means building a new value.
  const entry = ((await simulate(await build())).results?.[0]?.auth ?? [])
    .map((a) => xdr.SorobanAuthorizationEntry.fromXDR(a, "base64"))
    .find(
      (e) =>
        e.credentials.type === "sorobanCredentialsAddress" &&
        Address.fromScAddress(e.credentials.address.address).toString() === account,
    );
  if (!entry || entry.credentials.type !== "sorobanCredentialsAddress") {
    throw new Error("la simulación no pidió la firma de la cuenta inteligente");
  }

  // 2. The authorization payload: sha256 of the Soroban authorization preimage.
  const creds = entry.credentials.address;
  const expiration = (await call<{ sequence: number }>("getLatestLedger")).sequence + 100;
  const preimage = xdr.HashIdPreimage.envelopeTypeSorobanAuthorization(
    new xdr.HashIdPreimageSorobanAuthorization({
      networkId: hash(Buffer.from(Networks.TESTNET)),
      nonce: creds.nonce,
      signatureExpirationLedger: expiration,
      invocation: entry.rootInvocation,
    }),
  );
  const payload = Buffer.from(hash(Buffer.from(preimage.toXDR())));

  // 3. The signed entry, carrying the passkey assertion.
  const signed = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(
      new xdr.SorobanAddressCredentials({
        address: creds.address,
        nonce: creds.nonce,
        signatureExpirationLedger: expiration,
        signature: passkeySignature(keyFile, payload),
      }),
    ),
    rootInvocation: entry.rootInvocation,
  });

  // 4. Re-simulate with the signed entry (runs __check_auth for the real resource cost), attach
  //    the resources, sign as the payer and send.
  const sim = await simulate(await build([signed]));
  const tx = await build([signed], { data: sim.transactionData!, fee: sim.minResourceFee! });
  tx.sign(payer);
  const sent = await call<{ status: string; hash: string; errorResultXdr?: string }>(
    "sendTransaction",
    { transaction: tx.toXDR() },
  );
  if (sent.status === "ERROR") throw new Error(`envío: ${sent.errorResultXdr}`);
  for (let i = 0; i < 30; i++) {
    const res = await call<{ status: string }>("getTransaction", { hash: sent.hash });
    if (res.status === "SUCCESS") return sent.hash;
    if (res.status === "FAILED") throw new Error("la transacción falló");
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("la transacción no se confirmó a tiempo");
}

const [cmd, keyFile, ...rest] = process.argv.slice(2);
if (cmd === "keygen" && keyFile) {
  keygen(keyFile);
} else if (cmd === "pay" && keyFile && rest.length === 5) {
  const [account, token, to, amount, secret] = rest as [string, string, string, string, string];
  console.log(await pay(keyFile, account, token, to, amount, secret));
} else {
  console.error(
    "uso: passkey-pay.mts keygen <key.pem> | pay <key.pem> <C…> <token C…> <G…> <monto> <S…>",
  );
  process.exit(1);
}
