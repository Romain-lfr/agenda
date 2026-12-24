import "server-only";
import { blocsCours, lireIcs, telecharger } from "./ade";
import { COULEURS_LIEUX, LIEUX, PALETTE } from "./config";
import { plus } from "./dates";
import { chrono, debug, decrire } from "./debug";
import { nuitDu, reglage, regler, tousLesMoments } from "./db";
import { enBloc, occurrences } from "./moments";
import type { Bloc } from "./types";

type Cache = { ics: string; le: number };
export type EtatAde = { ics: string; le: number | null; erreur: string | null };

const HEURE = 3600e3;
let dernierEchec = 0;
const ERREUR_ADE = "ADE ne répond pas, les cours affichés sont ceux du dernier import";

/** Garde le calendrier ADE en base et le recharge toutes les heures. Si ADE est en panne, on garde l'ancien. */
export async function ade(forcer = false): Promise<EtatAde> {
  const cache = await reglage<Cache>("ade");
  const url = process.env.ADE_ICS_URL;
  const age = cache ? `${Math.round((Date.now() - cache.le) / 60e3)} min` : "aucun cache";
  if (!url) debug("agenda", "ADE_ICS_URL absent, on garde le cache", { age });
  if (!url) return { ics: cache?.ics ?? "", le: cache?.le ?? null, erreur: "Le lien iCal ADE n'est pas encore configuré" };
  const frais = cache && Date.now() - cache.le < HEURE;
  const echecRecent = Date.now() - dernierEchec < 60e3;
  if (!forcer && (frais || echecRecent)) {
    debug("agenda", echecRecent ? "ADE a échoué il y a moins d'une minute, on garde le cache" : "cours pris dans le cache", { age });
    return { ics: cache?.ics ?? "", le: cache?.le ?? null, erreur: echecRecent ? ERREUR_ADE : null };
  }
  debug("agenda", forcer ? "import ADE forcé" : "cache ADE périmé ou vide, import", { age });
  try {
    const neuf = { ics: await telecharger(url), le: Date.now() };
    await regler("ade", neuf);
    dernierEchec = 0;
    debug("agenda", "import ADE enregistré");
    return { ...neuf, erreur: null };
  } catch (e) {
    dernierEchec = Date.now();
    debug("agenda", "détail de l'échec ADE", { erreur: decrire(e), age });
    console.error("Import ADE raté :", e instanceof Error ? e.message : "erreur inconnue");
    return { ics: cache?.ics ?? "", le: cache?.le ?? null, erreur: ERREUR_ADE };
  }
}

export async function couleursLieux() {
  return (await reglage<number[]>("couleurs-lieux")) ?? COULEURS_LIEUX;
}

export type NuitPublique = { titre: string; phrase: string; court: string; bg: string; fg: string };

export async function nuitPublique(vendredi: string): Promise<NuitPublique | null> {
  const [n, couleurs] = await Promise.all([nuitDu(vendredi), couleursLieux()]);
  debug("agenda", "nuit du week-end", { vendredi, choisie: n !== null });
  if (!n) return null;
  const c = PALETTE[couleurs[n.lieu]] ?? PALETTE[0];
  const autre = n.texte || "Ailleurs";
  const titre = ["Chez lui", "Chez Maman", "Chez Papa", autre][n.lieu];
  const phrase = n.lieu === 3 ? autre : titre.replace("Chez", "chez");
  return { titre, phrase, court: n.lieu === 0 ? "Chez lui" : n.lieu === 3 ? autre : LIEUX[n.lieu], bg: c.bg, fg: c.fg };
}

/** Les blocs publics d'une semaine, rangés par jour (lundi en premier). */
export async function semaine(lun: string): Promise<{ date: string; blocs: Bloc[] }[]> {
  const dim = plus(lun, 6), temps = chrono();
  const [{ ics }, moments] = await Promise.all([ade(), tousLesMoments()]);
  const blocs = [
    ...blocsCours(lireIcs(ics).filter((c) => c.date >= lun && c.date <= dim)),
    ...moments.flatMap((m) => occurrences(m, lun, dim).map((d) => enBloc(m, d))),
  ].sort((a, b) => a.debut - b.debut);
  debug("agenda", "semaine construite", { du: lun, au: dim, moments: moments.length, blocs: blocs.length, temps: temps() });
  return Array.from({ length: 7 }, (_, i) => {
    const date = plus(lun, i);
    return { date, blocs: blocs.filter((b) => b.date === date) };
  });
}
