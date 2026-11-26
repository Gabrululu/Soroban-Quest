import { createFileRoute } from "@tanstack/react-router";
import { GithubUnavailable, profileFromCode } from "@/lib/server/github";
import {
  clearStateCookie,
  requestCookie,
  safeReturnPath,
  sessionCookie,
} from "@/lib/server/github-session";
import { identityStore } from "@/lib/server/identity-store";

/** Back from GitHub: check `state`, read the profile, store it and open the session. */
export const Route = createFileRoute("/auth/github/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const [state, returnTo] = (requestCookie(request, "sq_oauth_state") ?? "").split("|");
        const code = url.searchParams.get("code");
        const back = (status: string, cookie?: string) => {
          const target = new URL(safeReturnPath(returnTo), url.origin);
          target.searchParams.set("github", status);
          const headers = new Headers({ location: target.toString(), "cache-control": "no-store" });
          headers.append("set-cookie", clearStateCookie());
          if (cookie) headers.append("set-cookie", cookie);
          return new Response(null, { status: 302, headers });
        };

        if (!state || !code || url.searchParams.get("state") !== state) return back("error");
        try {
          const profile = await profileFromCode(code, `${url.origin}/auth/github/callback`);
          if (!profile) return back("error");
          await identityStore().upsertUser(profile);
          return back("ok", await sessionCookie(profile.id));
        } catch (error) {
          if (error instanceof GithubUnavailable) return back("unavailable");
          throw error;
        }
      },
    },
  },
});
