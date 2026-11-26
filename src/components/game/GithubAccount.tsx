import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BUILDER_RULES } from "@/lib/game/builder";
import { useGithub } from "@/lib/game/github";
import { useProgress } from "@/lib/game/progress";
import { linkWallet, refreshMyActivity } from "@/lib/github.functions";
import { GithubAvatar } from "./PlayerName";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/** GitHub identity panel: sign in, link the wallet signed in this browser, builder activity. */
export function GithubAccount() {
  const { me, loading, refresh, signOut, signInUrl } = useGithub();
  const { state } = useProgress();
  const link = useServerFn(linkWallet);
  const refreshActivity = useServerFn(refreshMyActivity);
  const [pending, setPending] = useState<"link" | "refresh" | "signout" | null>(null);

  if (loading || !me?.enabled) return null;

  async function run(kind: "link" | "refresh" | "signout", task: () => Promise<void>) {
    setPending(kind);
    try {
      await task();
    } catch {
      toast.error("No se pudo completar. Inténtalo de nuevo.");
    } finally {
      setPending(null);
    }
  }

  if (!me.user) {
    return (
      <section className="border-t border-foreground pt-7">
        <h2 className="text-xl">Tu perfil de constructor</h2>
        <p className="mt-3 max-w-xl font-editorial text-base italic text-muted-foreground">
          La clasificación agrupa a cada persona por su cuenta de GitHub: vincula tus billeteras,
          publica el código de tus contratos y suma XP por tus commits en proyectos de Soroban.
        </p>
        <a
          href={signInUrl()}
          className="mt-5 inline-flex bg-foreground px-5 py-3 font-display text-base text-background hover:bg-foreground/90"
        >
          INICIAR SESIÓN CON GITHUB ↗
        </a>
      </section>
    );
  }

  const { user, wallets, activity } = me;
  const canLink = !!state.address && !!state.addressToken && !wallets.includes(state.address);

  return (
    <section className="border-t border-foreground pt-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <GithubAvatar src={user.avatarUrl} login={user.login} size={40} />
          <div>
            <Link
              to="/u/$login"
              params={{ login: user.login }}
              className="font-display text-2xl hover:underline"
            >
              @{user.login}
            </Link>
            {user.name && <p className="text-xs text-muted-foreground">{user.name}</p>}
          </div>
        </div>
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => run("signout", signOut)}
          className="label-xs text-muted-foreground hover:text-foreground"
        >
          Cerrar sesión
        </button>
      </div>

      <h3 className="label-xs mt-6 text-muted-foreground">Billeteras vinculadas</h3>
      {wallets.length ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {wallets.map((w) => (
            <li key={w} title={w} className="border border-border px-2 py-1 font-mono text-xs">
              {short(w)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          Ninguna todavía. Firma «La llegada» con tu billetera mientras tienes la sesión abierta, o
          vincula la que ya firmaste en este navegador.
        </p>
      )}
      {canLink && (
        <Button
          type="button"
          disabled={pending !== null}
          onClick={() =>
            run("link", async () => {
              const res = await link({
                data: { address: state.address!, token: state.addressToken! },
              });
              if (res.ok) toast.success(res.message);
              else toast.error(res.message);
              await refresh();
            })
          }
          className="mt-3 rounded-none px-4 py-2 font-display text-sm"
        >
          {pending === "link" ? "VINCULANDO…" : `VINCULAR ${short(state.address!)}`}
        </Button>
      )}

      <h3 className="label-xs mt-6 text-muted-foreground">Actividad en GitHub (último año)</h3>
      <dl className="mt-2 grid grid-cols-2 border-y border-border sm:grid-cols-4">
        {[
          ["Racha", `${activity?.streak ?? 0}d`],
          ["Días activos", String(activity?.activeDays ?? 0)],
          ["PRs en Stellar", String(activity?.prsMerged ?? 0)],
          [
            "XP constructor",
            `+${(activity?.bonusXp ?? 0) + me.repos.reduce((s, r) => s + r.xp, 0)}`,
          ],
        ].map(([k, v]) => (
          <div key={k} className="border-r border-border p-3 last:border-r-0">
            <dt className="label-xs text-muted-foreground">{k}</dt>
            <dd className="mt-1 font-display text-2xl">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Cuentan los días con commits en repositorios de Soroban (con soroban-sdk en su Cargo.toml):
        +{BUILDER_RULES.xpPerActiveDay} XP por día, hasta {BUILDER_RULES.maxDaysPerWeek} días por
        semana, y +{BUILDER_RULES.xpPerMergedPr} XP por PR aceptado en la organización stellar.
        {activity && ` Actualizado ${new Date(activity.refreshedAt).toLocaleString("es")}.`}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={pending !== null}
        onClick={() =>
          run("refresh", async () => {
            const res = await refreshActivity();
            if (res.ok) toast.success(res.message);
            else toast.error(res.message);
            await refresh();
          })
        }
        className="mt-3 rounded-none text-xs uppercase"
      >
        {pending === "refresh" ? "Actualizando…" : "Actualizar actividad"}
      </Button>
    </section>
  );
}
