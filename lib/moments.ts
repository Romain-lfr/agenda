import { PALETTE, TEINTES } from "./config";
import { enDate, enMinutes, enNombre, heure, jourSemaine, lundi, nomJour } from "./dates";
import type { Bloc, Moment } from "./types";

/** Toutes les dates où un moment a lieu entre `du` et `au` inclus. */
export function occurrences(m: Moment, du: string, au: string): string[] {
  const debut = Math.max(enNombre(du), enNombre(m.date));
  const finBrute = Math.min(enNombre(au), m.jusquau && m.frequence !== "jamais" ? enNombre(m.jusquau) : Infinity);
  const res: string[] = [];
  const semaine0 = enNombre(lundi(m.date));
  for (let n = debut; n <= finBrute; n++) {
    const d = enDate(n);
    let ok = false;
    if (m.frequence === "jamais") ok = d === m.date;
    else if (m.frequence === "mois") ok = d.slice(8) === m.date.slice(8);
    else {
      const ecart = (enNombre(lundi(d)) - semaine0) / 7;
      ok = m.jours.includes(jourSemaine(d)) && (m.frequence === "semaine" || ecart % 2 === 0);
    }
    if (ok && !m.sauts.includes(d)) res.push(d);
  }
  return res;
}

export function duree(m: Pick<Moment, "debut" | "fin">) {
  const a = enMinutes(m.debut);
  let b = enMinutes(m.fin);
  if (b <= a) b += 1440;
  return [a, b] as const;
}

/** Version publique : la note d'un moment bloqué et un lieu masqué ne sortent jamais d'ici. */
export function enBloc(m: Moment, date: string): Bloc {
  const [debut, fin] = duree(m);
  const lieu = m.genre !== "bloque" && m.lieuVisible ? m.lieu : "";
  const titre = m.genre === "bloque" ? "Occupé" : m.titre || (m.genre === "soiree" ? "Soirée" : "Perso");
  const teinte = m.genre === "perso" ? PALETTE[m.couleur] ?? PALETTE[0] : TEINTES[m.genre];
  return {
    date, debut, fin, titre, court: titre,
    detail: `Jusqu’à ${heure(fin)}${lieu ? `, ${lieu}` : ""}`,
    bg: teinte.bg, fg: teinte.fg, petit: false,
  };
}

export function phraseRepetition(m: Pick<Moment, "frequence" | "jours" | "date" | "jusquau">) {
  if (m.frequence === "jamais") return "";
  const noms = [...m.jours].sort().map(nomJour);
  const liste = noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0];
  const base = m.frequence === "mois"
    ? `Le ${Number(m.date.slice(8))} de chaque mois`
    : `Chaque ${liste}${m.frequence === "2semaines" ? ", une semaine sur deux" : ""}`;
  return base + (m.jusquau ? `, jusqu’au ${m.jusquau.split("-").reverse().join("/")}` : "");
}
