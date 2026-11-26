import { useServerFn } from "@tanstack/react-start";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { getMe, signOutGithub, type Me } from "@/lib/github.functions";

const CALLBACK_MESSAGES: Record<string, [ok: boolean, message: string]> = {
  ok: [true, "Sesión iniciada con GitHub."],
  error: [false, "No se pudo iniciar sesión con GitHub. Inténtalo de nuevo."],
  unavailable: [false, "GitHub no respondió. Inténtalo de nuevo en un momento."],
};

interface GithubContextValue {
  me: Me | undefined;
  loading: boolean;
  /** Re-read the session (after linking a wallet, verifying a repo…). */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Sign-in URL that returns to the current page. */
  signInUrl: () => string;
}

const GithubContext = createContext<GithubContextValue | null>(null);

/** GitHub session (HttpOnly cookie on the server), read once per page load. */
export function GithubProvider({ children }: { children: ReactNode }) {
  const fetchMe = useServerFn(getMe);
  const doSignOut = useServerFn(signOutGithub);
  const [me, setMe] = useState<Me>();
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setMe(await fetchMe());
    } catch {
      // offline: keep what we had
    } finally {
      setLoading(false);
    }
  }, [fetchMe]);

  useEffect(() => {
    // The session lives in an HttpOnly cookie, so it can only be read through the server after
    // mount; this one-time fetch is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    // Result of the OAuth callback (?github=ok|error|unavailable): tell the player, clean the URL.
    const url = new URL(window.location.href);
    const status = url.searchParams.get("github");
    const message = status ? CALLBACK_MESSAGES[status] : undefined;
    if (message) {
      if (message[0]) toast.success(message[1]);
      else toast.error(message[1]);
      url.searchParams.delete("github");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [refresh]);

  const value = useMemo<GithubContextValue>(
    () => ({
      me,
      loading,
      refresh,
      signOut: async () => {
        await doSignOut();
        await refresh();
      },
      signInUrl: () => {
        const here = typeof window === "undefined" ? "/dashboard" : window.location.pathname;
        return `/auth/github?redirect=${encodeURIComponent(here)}`;
      },
    }),
    [me, loading, refresh, doSignOut],
  );

  return <GithubContext.Provider value={value}>{children}</GithubContext.Provider>;
}

export function useGithub() {
  const ctx = useContext(GithubContext);
  if (!ctx) throw new Error("useGithub must be used inside <GithubProvider>");
  return ctx;
}
