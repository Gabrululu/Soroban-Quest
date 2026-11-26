import { envVar } from "./runtime";

/** HMAC key for challenges and session tokens. Set SOROBAN_QUEST_SECRET in production. */
function serverSecret(): string {
  const secret = envVar("SOROBAN_QUEST_SECRET");
  if (secret) return secret;
  if (import.meta.env.PROD) {
    throw new Error("Falta la variable de entorno SOROBAN_QUEST_SECRET.");
  }
  return "soroban-quest-dev-secret";
}

/** base64url HMAC-SHA256 of `data` with the server secret. */
export async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(serverSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
  return btoa(String.fromCharCode(...mac))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Random hex string (`bytes` random bytes). */
export function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** Session token proving the holder signed a challenge with `address`'s key. */
export const walletSessionToken = (address: string) => hmac(`session:${address}`);

export async function hasValidWalletSession(address: string, token: string): Promise<boolean> {
  return (await walletSessionToken(address)) === token;
}
