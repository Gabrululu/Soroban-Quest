import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useGithub } from "@/lib/game/github";
import { verifyQuestRepo, type ActionResult } from "@/lib/github.functions";
import { RELEASE_WORKFLOW } from "@/lib/quests/release-workflow";
import type { Quest } from "@/lib/quests/types";

/**
 * "Publish your code" bonus for a completed contract quest: the repo's release must contain the
 * same .wasm that runs in the deployed contract.
 */
export function RepoProof({ quest }: { quest: Quest }) {
  const rules = quest.verification.github;
  const { me, refresh, signInUrl } = useGithub();
  const verify = useServerFn(verifyQuestRepo);
  const [repo, setRepo] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);

  if (!rules || !me?.enabled) return null;
  const verified = me.repos.find((r) => r.slug === quest.slug);

  async function submit() {
    setPending(true);
    setResult(null);
    try {
      const res = await verify({ data: { slug: quest.slug, repo } });
      setResult(res);
      if (res.ok) {
        toast.success(res.message);
        await refresh();
      } else toast.error(res.message);
    } catch (error) {
      const message =
        error instanceof Error && !/ZodError|\[/.test(error.message)
          ? error.message
          : "Escribe el repositorio como usuario/repositorio.";
      setResult({ ok: false, message });
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="border-t border-foreground pt-5">
      <h2 className="font-display text-2xl">PUBLICA TU CÓDIGO</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        +{rules.bonusXp} XP de constructor. Sube el código a un repositorio público tuyo (al menos{" "}
        {rules.minCommits} commit{rules.minCommits === 1 ? "" : "s"} con tu cuenta) y crea un
        release que adjunte el mismo <span className="font-mono">.wasm</span> que desplegaste:
        comparamos su SHA-256 con el contrato en la red de pruebas.
      </p>
      <pre className="mt-3 overflow-x-auto bg-muted p-3 font-mono text-xs text-primary">
        {`gh release create v1 target/wasm32v1-none/release/*.wasm`}
      </pre>
      <details className="mt-3 border-t border-border pt-3">
        <summary className="label-xs cursor-pointer text-muted-foreground hover:text-foreground">
          Recomendado: release reproducible con GitHub Actions
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Guarda esto como <span className="font-mono">.github/workflows/release.yml</span> (ajusta
          relative_path y package a tu contrato). Cada tag <span className="font-mono">v*</span>{" "}
          compila el contrato, crea el release con el .wasm y una atestación de origen. Despliega el
          archivo del release (
          <span className="font-mono">gh release download --pattern &apos;*.wasm&apos;</span>): su
          hash es el que se compara.
        </p>
        <pre className="mt-2 overflow-x-auto bg-muted p-3 font-mono text-xs text-foreground/90">
          {RELEASE_WORKFLOW}
        </pre>
      </details>

      {!me.user ? (
        <a href={signInUrl()} className="mt-4 inline-flex text-xs font-semibold underline">
          Inicia sesión con GitHub para verificar tu repositorio
        </a>
      ) : verified ? (
        <p className="mt-4 text-xs text-success">
          ✔ Verificado con{" "}
          <a
            href={`https://github.com/${verified.repo}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono underline"
          >
            {verified.repo}
          </a>{" "}
          (+{verified.xp} XP)
        </p>
      ) : (
        <>
          <label className="label-xs mt-4 block text-muted-foreground" htmlFor="repo">
            Repositorio
          </label>
          <input
            id="repo"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder={`${me.user.login}/mi-contrato`}
            className="mt-2 w-full border border-input bg-background px-3 py-2 font-mono text-xs text-foreground outline-none transition-colors placeholder:text-locked focus:border-primary"
          />
          <Button
            type="button"
            variant="outline"
            onClick={submit}
            disabled={pending || !repo.trim()}
            className="mt-3 w-full rounded-none text-xs uppercase"
          >
            {pending ? "Verificando…" : "Verificar código"}
          </Button>
        </>
      )}

      {result && (
        <div
          className={`mt-4 rounded-md border p-3 text-xs ${
            result.ok ? "border-success/50 text-success" : "border-danger/50 text-danger"
          }`}
        >
          <p>{result.message}</p>
          {result.details && (
            <dl className="mt-2 space-y-1 text-muted-foreground">
              {Object.entries(result.details).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt>{k}</dt>
                  <dd className="font-mono">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </section>
  );
}
