import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { AppShell } from "@/components/game/AppShell";
import { PlayerName, useIsMe } from "@/components/game/PlayerName";
import { getLeaderboard } from "@/lib/stellar.functions";
import { useGithub } from "@/lib/game/github";
import { useProgress } from "@/lib/game/progress";
import { levelFromXp } from "@/lib/game/levels";
import {
  LEADERBOARD_SORTS,
  type LeaderboardEntry,
  type LeaderboardSort,
} from "@/lib/game/leaderboard";

const VIEWS: Record<LeaderboardSort, { label: string; hint: string }> = {
  total: { label: "Total", hint: "XP de misiones más XP de constructor." },
  quests: { label: "Misiones", hint: "Solo XP de misiones verificadas en la red de pruebas." },
  builders: {
    label: "Constructores",
    hint: "XP por código publicado, commits en repos de Soroban y PRs aceptados en Stellar.",
  },
};

const COLUMNS: Record<
  LeaderboardSort,
  { header: string; cell: (row: LeaderboardEntry) => string | number; big?: boolean }[]
> = {
  total: [
    { header: "Nivel", cell: (r) => levelFromXp(r.xp) },
    { header: "XP total", cell: (r) => r.total.toLocaleString(), big: true },
    { header: "Misiones", cell: (r) => r.quests },
    { header: "Jefes", cell: (r) => r.bosses },
    { header: "Racha", cell: (r) => (r.streak ? `🔥 ${r.streak}d` : "—") },
  ],
  quests: [
    { header: "Nivel", cell: (r) => levelFromXp(r.xp) },
    { header: "XP", cell: (r) => r.xp.toLocaleString(), big: true },
    { header: "Misiones", cell: (r) => r.quests },
    { header: "Jefes", cell: (r) => r.bosses },
  ],
  builders: [
    {
      header: "XP constructor",
      cell: (r) => (r.repoXp + r.activityXp).toLocaleString(),
      big: true,
    },
    { header: "Código", cell: (r) => (r.repoXp ? `+${r.repoXp}` : "—") },
    { header: "Días activos", cell: (r) => r.activeDays },
    { header: "Racha", cell: (r) => (r.streak ? `🔥 ${r.streak}d` : "—") },
    { header: "PRs", cell: (r) => r.prsMerged },
  ],
};

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "Clasificación — Soroban Quest" },
      {
        name: "description",
        content: "Clasificación de Soroban Quest por XP, misiones y jefes.",
      },
      { property: "og:title", content: "Clasificación — Soroban Quest" },
      {
        property: "og:description",
        content: "Descubre tu posición entre quienes construyen en Soroban Quest.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: z.object({ vista: z.enum(LEADERBOARD_SORTS).optional() }),
  loaderDeps: ({ search }) => ({ sort: search.vista ?? "total" }),
  loader: ({ deps }) => getLeaderboard({ data: { limit: 50, sort: deps.sort } }),
  component: Leaderboard,
});

function Leaderboard() {
  const rows = Route.useLoaderData();
  const sort = Route.useSearch().vista ?? "total";
  const { state, completedCount, level } = useProgress();
  const { me, signInUrl } = useGithub();
  const isMe = useIsMe();
  const myRank = rows.findIndex(isMe);
  const columns = COLUMNS[sort];

  return (
    <AppShell>
      <header className="border-t-4 border-foreground pt-6">
        <p className="label-xs text-boss">05 / Salón de creadores</p>
        <h1 className="mt-4 text-6xl leading-none sm:text-8xl">Clasificación.</h1>
        <nav className="mt-8 flex flex-wrap gap-2" aria-label="Vista de la clasificación">
          {LEADERBOARD_SORTS.map((key) => (
            <Link
              key={key}
              to="/leaderboard"
              search={key === "total" ? {} : { vista: key }}
              className={`border px-4 py-2 font-display text-sm uppercase ${
                key === sort
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {VIEWS[key].label}
            </Link>
          ))}
        </nav>
        <p className="mt-3 text-xs text-muted-foreground">{VIEWS[sort].hint}</p>
      </header>

      {rows.length ? (
        <div className="mt-12 overflow-x-auto border-t border-foreground">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-foreground text-left">
                {["Puesto", "Participante", ...columns.map((c) => c.header)].map((h) => (
                  <th key={h} className="label-xs px-4 py-4 text-muted-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr
                  key={row.id}
                  className={`border-b border-border ${i === myRank ? "bg-primary/20" : ""}`}
                >
                  <td className="px-4 py-4 font-display text-3xl text-xp">
                    {String(i + 1).padStart(2, "0")}
                  </td>
                  <td className="max-w-[16rem] px-4 py-4">
                    <PlayerName row={row} isMe={i === myRank} />
                  </td>
                  {columns.map((c) => (
                    <td
                      key={c.header}
                      className={`px-4 py-4 ${c.big ? "font-display text-xl" : ""} ${
                        c.header === "Nivel" ? "text-muted-foreground" : ""
                      }`}
                    >
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs text-muted-foreground">
            Solo cuentan misiones verificadas por el servidor en la red de pruebas. Cada persona
            aparece una vez por su cuenta de GitHub, con todas sus billeteras vinculadas; las
            billeteras sin vincular aparecen por su dirección. Se actualiza cada 30 segundos.
            {state.address && myRank === -1 && " Firma «La llegada» para aparecer aquí."}
          </p>
          {me?.enabled && !me.user && (
            <p className="mt-2 text-xs">
              <a href={signInUrl()} className="font-semibold underline">
                Inicia sesión con GitHub
              </a>{" "}
              para aparecer con tu perfil y sumar XP de constructor.
            </p>
          )}
        </div>
      ) : (
        <section className="mt-12 grid gap-10 border-t border-foreground pt-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-4xl">EL SALÓN ESTÁ VACÍO</h2>
            <p className="mt-4 max-w-xl font-editorial text-xl italic text-muted-foreground">
              Todavía no hay nadie en la clasificación. Las primeras personas que completen misiones
              verificadas en la red de pruebas serán quienes lo inauguren.
            </p>
            <Link
              to="/map"
              className="mt-8 inline-flex bg-primary px-5 py-3 font-display text-base text-primary-foreground hover:bg-primary/90"
            >
              IR AL MAPA ↗
            </Link>
          </div>
          <aside className="border-t border-foreground pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <h2 className="label-xs text-muted-foreground">Tu progreso</h2>
            <dl className="mt-4 grid grid-cols-3 border-t border-border">
              {[
                ["Nivel", String(level.level)],
                ["XP", state.xp.toLocaleString()],
                ["Misiones", String(completedCount)],
              ].map(([k, v]) => (
                <div key={k} className="border-r border-border p-3 last:border-r-0">
                  <dt className="label-xs text-muted-foreground">{k}</dt>
                  <dd className="mt-1 font-display text-2xl">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Aparecerás aquí cuando firmes «La llegada» con tu billetera: desde ese momento cada
              misión verificada suma a la clasificación pública.
            </p>
          </aside>
        </section>
      )}
    </AppShell>
  );
}
