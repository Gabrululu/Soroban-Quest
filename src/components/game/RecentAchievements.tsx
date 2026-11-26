import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useProgress } from "@/lib/game/progress";
import { QUESTS } from "@/lib/quests/data";
import type { Quest } from "@/lib/quests/types";

/** Every achievement and the quest that grants it; names and icons come from the quest data. */
const ACHIEVEMENTS = QUESTS.flatMap((quest) =>
  quest.rewards.achievement && !quest.comingSoon ? [{ ...quest.rewards.achievement, quest }] : [],
);
const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

const DAY_MS = 86_400_000;
const relative = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** "hace 3 días", "ayer", "hoy"… */
function since(iso: string, now: number): string {
  const days = Math.round((Date.parse(iso) - now) / DAY_MS);
  if (days === 0) return "hoy";
  if (Math.abs(days) < 30) return relative.format(days, "day");
  return new Date(iso).toLocaleDateString("es", { day: "numeric", month: "short" });
}

const questNumber = (quest: Quest) => `Misión ${String(quest.id).padStart(2, "0")}`;

export function RecentAchievements() {
  const { state, statusOf } = useProgress();
  // Read the clock once per mount: rendering stays pure and "Nuevo" doesn't flicker.
  const [now] = useState(() => Date.now());
  const earned = [...state.achievements]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .map((a) => ({ ...a, info: BY_ID.get(a.id) }));
  const recent = earned.slice(0, 4);
  const owned = new Set(earned.map((a) => a.id));
  // Next one to chase: the first unlocked quest whose achievement is still missing.
  const next = ACHIEVEMENTS.find((a) => !owned.has(a.id) && statusOf(a.quest.slug) !== "LOCKED");
  const total = ACHIEVEMENTS.length;
  const percent = total ? Math.round((owned.size / total) * 100) : 0;

  return (
    <section className="border-t border-foreground pt-7" aria-labelledby="recent-achievements">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
        <h2 id="recent-achievements" className="text-xl">
          Logros recientes
        </h2>
        <span className="label-xs text-muted-foreground">
          {owned.size} de {total} desbloqueados
        </span>
      </div>
      <div
        className="mb-6 h-1.5 w-full bg-muted"
        role="progressbar"
        aria-label="Logros desbloqueados"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-secondary transition-[width]" style={{ width: `${percent}%` }} />
      </div>

      {recent.length === 0 && (
        <p className="mb-4 font-editorial italic text-muted-foreground">
          Cada misión completada deja una marca aquí. La primera está a cinco minutos.
        </p>
      )}

      <ol className="grid gap-3 sm:grid-cols-2">
        {recent.map((a, i) => {
          const fresh = now - Date.parse(a.at) < DAY_MS;
          return (
            <li key={a.id}>
              <article
                className={`relative flex h-full gap-4 border p-4 ${
                  i === 0
                    ? "border-foreground bg-secondary/15 shadow-[4px_4px_0_var(--foreground)]"
                    : "border-border bg-card"
                }`}
              >
                <span
                  aria-hidden
                  className="flex size-14 shrink-0 items-center justify-center border border-secondary bg-secondary/20 text-3xl"
                >
                  {a.info?.quest.icon ?? a.icon}
                </span>
                <div className="min-w-0">
                  <p className="label-xs text-boss">
                    {a.info ? questNumber(a.info.quest) : "Logro"} · {since(a.at, now)}
                  </p>
                  <h3 className="mt-1 break-words font-display text-lg uppercase leading-tight">
                    {a.info?.name ?? a.name}
                  </h3>
                  {a.info && (
                    <Link
                      to="/quests/$slug"
                      params={{ slug: a.info.quest.slug }}
                      className="mt-1 line-clamp-2 block font-editorial text-sm italic text-muted-foreground hover:text-foreground hover:underline"
                    >
                      {a.info.quest.title}
                    </Link>
                  )}
                </div>
                {fresh && (
                  <span className="label-xs absolute right-2 top-2 bg-primary px-1.5 py-0.5 text-primary-foreground">
                    Nuevo
                  </span>
                )}
              </article>
            </li>
          );
        })}

        {next && (
          <li>
            <Link
              to="/quests/$slug"
              params={{ slug: next.quest.slug }}
              className="group flex h-full gap-4 border border-dashed border-foreground/40 p-4 transition-colors hover:border-foreground hover:bg-primary/10"
            >
              <span
                aria-hidden
                className="flex size-14 shrink-0 items-center justify-center border border-dashed border-border text-2xl opacity-40 grayscale transition group-hover:opacity-80 group-hover:grayscale-0"
              >
                {next.quest.icon}
              </span>
              <span className="min-w-0">
                <span className="label-xs block text-muted-foreground">Próximo logro</span>
                <span className="mt-1 block break-words font-display text-lg uppercase leading-tight">
                  {next.name}
                </span>
                <span className="mt-1 line-clamp-2 block font-editorial text-sm italic text-muted-foreground">
                  Completa «{next.quest.title}» <span className="not-italic">↗</span>
                </span>
              </span>
            </Link>
          </li>
        )}
      </ol>

      {owned.size === total && total > 0 && (
        <p className="mt-4 font-editorial italic text-muted-foreground">
          Tienes todos los logros de Lumina. ¿Ya viste tus insignias en tu perfil?
        </p>
      )}
    </section>
  );
}
