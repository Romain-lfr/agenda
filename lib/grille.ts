import { heure } from "./dates";
import type { Bloc } from "./types";

/** Quand deux blocs se chevauchent, ils se partagent la largeur de la colonne. */
export function placer<T extends Pick<Bloc, "debut" | "fin">>(blocs: T[]) {
  const tries = [...blocs].sort((a, b) => a.debut - b.debut || b.fin - a.fin);
  const res: { bloc: T; voie: number; voies: number }[] = [];
  let groupe: typeof res = [], finGroupe = -1, fins: number[] = [];
  const fermer = () => { for (const x of groupe) x.voies = fins.length; groupe = []; fins = []; };
  for (const bloc of tries) {
    if (bloc.debut >= finGroupe) { fermer(); finGroupe = -1; }
    let voie = fins.findIndex((f) => f <= bloc.debut);
    if (voie < 0) voie = fins.length;
    fins[voie] = bloc.fin;
    finGroupe = Math.max(finGroupe, bloc.fin);
    const x = { bloc, voie, voies: 1 };
    groupe.push(x);
    res.push(x);
  }
  fermer();
  return res;
}

export function resume(blocs: Bloc[]) {
  if (!blocs.length) return "Libre toute la journée";
  const debut = Math.min(...blocs.map((b) => b.debut)), fin = Math.max(...blocs.map((b) => b.fin));
  if (debut >= 720) return `Libre jusqu’à ${heure(debut)}`;
  if (fin <= 1020) return `Libre après ${heure(fin)}`;
  return `Pris de ${heure(debut)} à ${heure(fin)}`;
}
