// Logs de débogage, côté serveur (terminal) et navigateur (console).
// Allumés avec `npm run dev`, éteints en ligne. NEXT_PUBLIC_DEBUG_AGENDA=1 force l'allumage, 0 l'extinction.
// Ne jamais y mettre un mot de passe, le code de partage, un lien ADE, l'adresse de la base ou le contenu d'un moment.
const choix = process.env.NEXT_PUBLIC_DEBUG_AGENDA;
export const DEBUG = choix ? choix === "1" : process.env.NODE_ENV === "development";

type Zone = "config" | "acces" | "ade" | "agenda" | "db" | "action" | "page" | "ecran" | "erreur";

export function debug(zone: Zone, message: string, infos?: Record<string, unknown>) {
  if (!DEBUG) return;
  if (infos) console.log(`[agenda:${zone}] ${message}`, infos);
  else console.log(`[agenda:${zone}] ${message}`);
}

/** Lance le chronomètre et renvoie une fonction qui donne le temps écoulé, par exemple "12 ms". */
export function chrono() {
  const debut = performance.now();
  return () => `${Math.round(performance.now() - debut)} ms`;
}

/** Retire les adresses complètes et le code de partage d'un texte. */
export const masquer = (t: string) => t.replace(/\b[a-z]+:\/\/\S+/gi, "<adresse masquée>").replace(/\/a\/[^/?\s]+/g, "/a/<code>");

/** Message d'une erreur, avec sa cause (ex. ENOTFOUND) et sans adresse secrète. */
export function decrire(e: unknown): string {
  if (!(e instanceof Error)) return "erreur inconnue";
  const code = (e as { code?: unknown }).code;
  const cause = e.cause instanceof Error ? `, cause : ${decrire(e.cause)}` : "";
  return `${e.name} : ${masquer(e.message)}${code ? ` (${String(code)})` : ""}${cause}`;
}
