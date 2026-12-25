// Calculs du créneau qu'on pose, étire ou déplace dans la semaine. Heures en minutes, la fin peut dépasser 1440.
export type Creneau = readonly [debut: number, fin: number];
export const PAS = 15;
const DERNIER = 1440 - PAS; // dernier début possible, et durée maximale

const borner = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const arrondir = (n: number) => Math.round(n / PAS) * PAS;

/** Un nouveau créneau à l'endroit touché, calé sur la demi-heure : 3 h le soir, 1 h sinon. */
export function poser(min: number): Creneau {
  const debut = borner(Math.floor(min / 30) * 30, 0, 1410);
  return [debut, debut + (debut >= 1080 ? 180 : 60)];
}
export function deplacer([a, b]: Creneau, min: number): Creneau {
  const debut = borner(arrondir(min), 0, DERNIER);
  return [debut, debut + b - a];
}
export function etirer([a, b]: Creneau, bord: "debut" | "fin", min: number): Creneau {
  return bord === "debut"
    ? [borner(arrondir(min), Math.max(0, b - DERNIER), Math.min(DERNIER, b - PAS)), b]
    : [a, borner(arrondir(min), a + PAS, a + DERNIER)];
}
/** Un créneau tracé à la souris, dans un sens ou dans l'autre. */
export function tracer(depart: number, arrivee: number): Creneau {
  const debut = borner(Math.floor(Math.min(depart, arrivee) / PAS) * PAS, 0, DERNIER);
  return etirer([debut, debut + PAS], "fin", Math.max(depart, arrivee));
}

/** Heures affichées d'habitude dans la semaine. */
export const FENETRE = [7, 22] as const;
/** Heures à afficher : 7h-22h, élargies pour un moment qui tombe en dehors et pour tout le créneau choisi. */
export function fenetre(blocs: { debut: number; fin: number }[], choisi: Creneau | null, max: number): [number, number] {
  const tard = blocs.filter((b) => b.debut >= FENETRE[1] * 60).map((b) => b.fin);
  return [
    Math.floor(Math.min(FENETRE[0] * 60, ...blocs.map((b) => b.debut), ...(choisi ? [choisi[0]] : [])) / 60),
    Math.min(max, Math.ceil(Math.max(FENETRE[1] * 60, ...tard, ...(choisi ? [choisi[1]] : [])) / 60)),
  ];
}
