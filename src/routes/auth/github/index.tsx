import { createFileRoute } from "@tanstack/react-router";
import { authorizeUrl, oauthConfig } from "@/lib/server/github";
import { safeReturnPath, stateCookie } from "@/lib/server/github-session";
import { randomHex } from "@/lib/server/secret";

/** Start GitHub sign-in: random `state` in a short-lived cookie, then off to GitHub. */
export const Route = createFileRoute("/auth/github/")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const url = new URL(request.url);
        const config = oauthConfig();
        if (!config) {
          return new Response("El inicio de sesión con GitHub no está configurado.", {
            status: 503,
          });
        }
        const returnTo = safeReturnPath(url.searchParams.get("redirect"));
        const state = randomHex(16);
        const redirectUri = `${url.origin}/auth/github/callback`;
        return new Response(null, {
          status: 302,
          headers: {
            location: authorizeUrl(config.clientId, redirectUri, state),
            "set-cookie": stateCookie(`${state}|${returnTo}`),
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
