import { Link } from "@tanstack/react-router";
import type { LeaderboardEntry } from "@/lib/game/leaderboard";
import { useGithub } from "@/lib/game/github";
import { useProgress } from "@/lib/game/progress";

/** True when the row is the current player (GitHub login or the wallet in this browser). */
export function useIsMe() {
  const { me } = useGithub();
  const { state } = useProgress();
  return (row: LeaderboardEntry) =>
    row.github
      ? row.github.login.toLowerCase() === me?.user?.login.toLowerCase()
      : !!row.address && row.address === state.address;
}

export function GithubAvatar({
  src,
  login,
  size = 28,
}: {
  src: string | null;
  login: string;
  size?: number;
}) {
  return src ? (
    <img
      src={`${src}${src.includes("?") ? "&" : "?"}s=${size * 2}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 border border-border bg-muted"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center bg-secondary font-display text-xs text-background"
      style={{ width: size, height: size }}
    >
      {login.slice(0, 2).toUpperCase()}
    </span>
  );
}

/** GitHub players link to their profile; unlinked wallets show a short address. */
export function PlayerName({ row, isMe }: { row: LeaderboardEntry; isMe: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {row.github ? (
        <>
          <GithubAvatar src={row.github.avatarUrl} login={row.github.login} />
          <Link
            to="/u/$login"
            params={{ login: row.github.login }}
            className="truncate font-semibold hover:underline"
          >
            @{row.github.login}
          </Link>
        </>
      ) : (
        <span className="truncate font-mono font-semibold" title={row.address}>
          {row.address?.slice(0, 4)}…{row.address?.slice(-4)}
        </span>
      )}
      {isMe && <span className="font-sans text-xs text-xp">(tú)</span>}
    </span>
  );
}
