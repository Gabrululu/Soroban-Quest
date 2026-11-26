import { deleteCookie, getCookie } from "@tanstack/react-start/server";
import { hmac } from "./secret";

/** HttpOnly cookie holding `${githubId}.${expiresAt}.${mac}`; the MAC makes it unforgeable. */
const SESSION_COOKIE = "sq_github";
const SESSION_TTL_S = 30 * 86_400;

/** OAuth `state` (CSRF protection) plus the path to return to after the callback. */
const STATE_COOKIE = "sq_oauth_state";
const STATE_TTL_S = 10 * 60;

function serialize(name: string, value: string, maxAge: number, path: string): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${path}`,
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Lax",
    ...(import.meta.env.PROD ? ["Secure"] : []),
  ].join("; ");
}

/** Set-Cookie value for a new GitHub session (the OAuth routes return raw Responses). */
export async function sessionCookie(githubId: number): Promise<string> {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_S;
  const body = `${githubId}.${expiresAt}`;
  return serialize(SESSION_COOKIE, `${body}.${await hmac(`github:${body}`)}`, SESSION_TTL_S, "/");
}

/** Sign out (from a server function). */
export function endGithubSession() {
  deleteCookie(SESSION_COOKIE, { path: "/" });
}

async function verifySession(value: string | undefined): Promise<number | undefined> {
  const [id, expiresAt, mac] = value?.split(".") ?? [];
  if (!id || !expiresAt || !mac || !/^\d+$/.test(id) || !/^\d+$/.test(expiresAt)) return undefined;
  if (Number(expiresAt) < Date.now() / 1000) return undefined;
  if ((await hmac(`github:${id}.${expiresAt}`)) !== mac) return undefined;
  return Number(id);
}

/** GitHub account ID of the signed-in player (inside a server function), or undefined. */
export function currentGithubId(): Promise<number | undefined> {
  return verifySession(getCookie(SESSION_COOKIE));
}

export const stateCookie = (state: string) => serialize(STATE_COOKIE, state, STATE_TTL_S, "/auth");
export const clearStateCookie = () => serialize(STATE_COOKIE, "", 0, "/auth");

/** Read a cookie from a raw request (OAuth routes). */
export function requestCookie(request: Request, name: "sq_oauth_state"): string | undefined {
  for (const part of request.headers.get("cookie")?.split(";") ?? []) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** Only same-site paths are valid return targets (no open redirects). */
export function safeReturnPath(path: string | null | undefined): string {
  return path && /^\/(?![/\\])[\w\-./?=&%]*$/.test(path) ? path : "/dashboard";
}
