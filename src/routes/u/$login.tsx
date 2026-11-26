import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { AppShell } from "@/components/game/AppShell";
import { GithubAvatar } from "@/components/game/PlayerName";
import { BADGES } from "@/lib/game/badges";
import { levelProgress } from "@/lib/game/levels";
import { getProfile } from "@/lib/github.functions";
import { QUESTS, getQuest } from "@/lib/quests/data";

export const Route = createFileRoute("/u/$login")({
  loader: async ({ params }) => {
    const profile = await getProfile({ data: { login: params.login } });
    if (!profile) throw notFound();
    return profile;
  },
  head: ({ loaderData }) => {
    const title = loaderData
      ? `@${loaderData.login} — Soroban Quest`
      : "Perfil no encontrado — Soroban Quest";
    return {
      meta: [
        { title },
        { property: "og:title", content: title },
        {
          name: "description",
          content: "Misiones, contratos publicados y actividad de constructor en Soroban Quest.",
        },
      ],
    };
  },
  component: ProfilePage,
});

function ProfilePage() {
  const p = Route.useLoaderData();
  const done = new Set(p.completed);
  const questXp = QUESTS.filter((q) => done.has(q.slug)).reduce((s, q) => s + q.rewards.xp, 0);
  const repoXp = p.repos.reduce((s, r) => s + r.xp, 0);
  const builderXp = repoXp + (p.activity?.bonusXp ?? 0);
  const level = levelProgress(questXp);
  const badgeInput = {
    completed: done,
    repos: p.repos.length,
    prsMerged: p.activity?.prsMerged ?? 0,
    streak: p.activity?.streak ?? 0,
    activeDays: p.activity?.activeDays ?? 0,
  };
  const badges = BADGES.map((b) => ({ ...b, has: b.earned(badgeInput) }));
  const earned = badges.filter((b) => b.has).length;

  return (
    <AppShell>
      <header className="border-t-4 border-foreground pt-6">
        <p className="label-xs text-boss">Perfil de constructor</p>
        <div className="mt-5 flex flex-wrap items-center gap-5">
          <GithubAvatar src={p.avatarUrl} login={p.login} size={72} />
          <div className="min-w-0">
            <h1 className="break-words font-display text-5xl leading-none sm:text-7xl">
              @{p.login}
            </h1>
            {p.name && (
              <p className="mt-2 font-editorial text-xl italic text-muted-foreground">{p.name}</p>
            )}
          </div>
          <a
            href={`https://github.com/${p.login}`}
            target="_blank"
            rel="noreferrer"
            className="label-xs ml-auto hover:underline"
          >
            GitHub ↗
          </a>
        </div>
        <dl className="mt-9 grid grid-cols-2 border-y border-foreground sm:grid-cols-5">
          {[
            ["Nivel", `${level.level} · ${level.title}`],
            ["XP misiones", questXp.toLocaleString()],
            ["XP constructor", builderXp.toLocaleString()],
            ["Racha", p.activity?.streak ? `🔥 ${p.activity.streak}d` : "—"],
            ["PRs en Stellar", String(p.activity?.prsMerged ?? 0)],
          ].map(([k, v]) => (
            <div key={k} className="border-r border-border p-3 last:border-r-0">
              <dt className="label-xs text-muted-foreground">{k}</dt>
              <dd className="mt-1 font-display text-xl">{v}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-8" aria-labelledby="badges">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="badges" className="label-xs text-muted-foreground">
              Insignias
            </h2>
            <span className="label-xs text-muted-foreground">
              {earned} de {badges.length}
            </span>
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {badges.map((b) => (
              <li
                key={b.id}
                title={b.description}
                className={`flex items-start gap-3 border p-3 ${
                  b.has ? "border-primary bg-primary/10" : "border-border text-locked opacity-60"
                }`}
              >
                <span className="text-2xl" aria-hidden>
                  {b.has ? b.icon : "◇"}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{b.name}</span>
                  <span className="block text-xs text-muted-foreground">{b.description}</span>
                  <span className="sr-only">{b.has ? "Obtenida" : "Pendiente"}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </header>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section className="border-t border-foreground pt-5">
          <h2 className="font-display text-3xl">MISIONES</h2>
          <ul className="mt-4 space-y-2">
            {QUESTS.filter((q) => !q.comingSoon).map((q) => {
              const repo = p.repos.find((r) => r.slug === q.slug);
              return (
                <li
                  key={q.slug}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2 text-sm"
                >
                  <span className={done.has(q.slug) ? "" : "text-locked"}>
                    {done.has(q.slug) ? "✔" : "◻"} {q.icon} {q.title}
                  </span>
                  {repo && (
                    <a
                      href={`https://github.com/${repo.repo}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-xs text-primary hover:underline"
                    >
                      {repo.repo} ↗
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="border-t border-foreground pt-5">
          <h2 className="font-display text-3xl">CÓDIGO PUBLICADO</h2>
          {p.repos.length ? (
            <ul className="mt-4 space-y-3">
              {p.repos.map((r) => (
                <li key={r.slug} className="border-l-4 border-primary pl-3">
                  <a
                    href={`https://github.com/${r.repo}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-sm font-semibold hover:underline"
                  >
                    {r.repo}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {getQuest(r.slug)?.title ?? r.slug} · +{r.xp} XP ·{" "}
                    {new Date(r.verifiedAt).toLocaleDateString("es")}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 font-editorial italic text-muted-foreground">
              Todavía no hay contratos con código verificado.
            </p>
          )}
          <p className="mt-6 text-xs text-muted-foreground">
            {p.activity?.activeDays ?? 0} días con commits en repositorios de Soroban en el último
            año.{" "}
            <Link to="/leaderboard" search={{ vista: "builders" }} className="underline">
              Ver clasificación de constructores
            </Link>
          </p>
        </section>
      </div>
    </AppShell>
  );
}
