import { QUESTS } from "@/lib/quests/data";

/** What a public profile knows about a player; badges are derived from it, never stored. */
export interface BadgeInput {
  completed: ReadonlySet<string>;
  /** Quest repos verified for the "publish your code" bonus. */
  repos: number;
  prsMerged: number;
  /** Current streak (already 0 when stale). */
  streak: number;
  activeDays: number;
}

export interface Badge {
  id: string;
  icon: string;
  name: string;
  description: string;
  earned: (input: BadgeInput) => boolean;
}

const BOSSES = QUESTS.filter((q) => q.region === "boss").map((q) => q.slug);
const PLAYABLE = QUESTS.filter((q) => !q.comingSoon).map((q) => q.slug);

export const BADGES: Badge[] = [
  {
    id: "code-published",
    icon: "📦",
    name: "Código publicado",
    description: "Verificó en GitHub el código de un contrato desplegado.",
    earned: (i) => i.repos >= 1,
  },
  {
    id: "portfolio",
    icon: "🗂",
    name: "Portafolio",
    description: "Cinco contratos con su código verificado.",
    earned: (i) => i.repos >= 5,
  },
  {
    id: "stellar-contributor",
    icon: "🔀",
    name: "Contribuye a Stellar",
    description: "Un pull request aceptado en la organización stellar.",
    earned: (i) => i.prsMerged >= 1,
  },
  {
    id: "streak-7",
    icon: "🔥",
    name: "Semana en racha",
    description: "Siete días seguidos con commits en proyectos de Soroban.",
    earned: (i) => i.streak >= 7,
  },
  {
    id: "builder-30",
    icon: "🛠",
    name: "Constructor constante",
    description: "Treinta días con commits en proyectos de Soroban en el último año.",
    earned: (i) => i.activeDays >= 30,
  },
  {
    id: "verified-build",
    icon: "🔏",
    name: "Build verificado",
    description: "Desplegó un WASM compilado y atestado por GitHub Actions.",
    earned: (i) => i.completed.has("verified-build"),
  },
  {
    id: "boss-hunter",
    icon: "🐉",
    name: "Cazajefes",
    description: "Venció a todos los jefes de Lumina.",
    earned: (i) => BOSSES.every((s) => i.completed.has(s)),
  },
  {
    id: "lumina-complete",
    icon: "🌟",
    name: "Lumina completa",
    description: "Completó todas las misiones disponibles.",
    earned: (i) => PLAYABLE.every((s) => i.completed.has(s)),
  },
];
