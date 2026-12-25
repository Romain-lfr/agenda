"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bonMotDePasse, exigerAdmin, fermerSession, motDePasse, ouvrirSession } from "@/lib/acces";
import { ade, couleursLieux } from "@/lib/agenda";
import { LIEUX, PALETTE } from "@/lib/config";
import { dateValide, heureValide, jourSemaine } from "@/lib/dates";
import { debug } from "@/lib/debug";
import { choisirNuit, compterEssai, enregistrerMoment, oublierEssais, regler, supprimerMoment, unMoment } from "@/lib/db";
import type { Frequence, Genre, Moment } from "@/lib/types";

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const indice = (v: unknown, n: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : null);

const refus = (action: string, message: string) => { debug("action", `${action} refusé : ${message}`); return message; };

export async function connexion(_: string | null, f: FormData): Promise<string | null> {
  if (!motDePasse()) return refus("connexion", "ADMIN_PASSWORD manque ou fait moins de 10 caractères. Regarde le guide.");
  if ((await compterEssai(Math.floor(Date.now() / 900e3))) > 10) return refus("connexion", "Trop d’essais. Réessaie dans 15 minutes.");
  if (!bonMotDePasse(String(f.get("motdepasse") ?? ""))) return refus("connexion", "Mauvais mot de passe.");
  await oublierEssais();
  await ouvrirSession();
  redirect("/admin");
}

export async function deconnexion() {
  debug("action", "deconnexion");
  await fermerSession();
  redirect("/admin");
}

export async function changerNuit(vendredi: string, lieu: number | null, autre: string) {
  await exigerAdmin();
  if (!dateValide(vendredi) || jourSemaine(vendredi) !== 4) { refus("changerNuit", "date invalide ou pas un vendredi"); return; }
  const i = lieu === null ? null : indice(lieu, LIEUX.length);
  debug("action", "changerNuit", { vendredi, lieu: i });
  await choisirNuit(vendredi, i === null ? null : { lieu: i, texte: i === 3 ? texte(autre, 60) : "" });
  revalidatePath("/admin");
}

export async function changerCouleurLieu(lieu: number, couleur: number) {
  await exigerAdmin();
  const l = indice(lieu, LIEUX.length), c = indice(couleur, PALETTE.length);
  if (l === null || c === null) { refus("changerCouleurLieu", "lieu ou couleur inconnu"); return; }
  debug("action", "changerCouleurLieu", { lieu: l, couleur: c });
  await regler("couleurs-lieux", (await couleursLieux()).map((v, i) => (i === l ? c : v)));
  revalidatePath("/admin");
}

export async function actualiserAde() {
  await exigerAdmin();
  debug("action", "actualiserAde");
  await ade(true);
  revalidatePath("/admin");
}

/** Renvoie le message à afficher si le moment est refusé, ou "" s'il est enregistré. */
export async function sauverMoment(m: Omit<Moment, "id">, id?: string): Promise<string> {
  await exigerAdmin();
  const genres: Genre[] = ["bloque", "soiree", "perso"], frequences: Frequence[] = ["jamais", "semaine", "2semaines", "mois"];
  if (!genres.includes(m.genre) || !frequences.includes(m.frequence)) return refus("sauverMoment", "Ce type de moment n’existe pas.");
  if (!dateValide(m.date)) return refus("sauverMoment", "Choisis un jour.");
  if (!heureValide(m.debut) || !heureValide(m.fin)) return refus("sauverMoment", "Choisis l’heure de début et de fin.");
  if (m.debut === m.fin) return refus("sauverMoment", "L’heure de fin doit être différente du début.");
  const repete = m.frequence !== "jamais";
  if (repete && m.jusquau && (!dateValide(m.jusquau) || m.jusquau < m.date)) return refus("sauverMoment", "La date de fin doit être après la première date.");
  const jours = [...new Set(Array.isArray(m.jours) ? m.jours.filter((j) => indice(j, 7) !== null) : [])].sort();
  if ((m.frequence === "semaine" || m.frequence === "2semaines") && !jours.length) return refus("sauverMoment", "Choisis au moins un jour de la semaine.");
  if (id && !(await unMoment(id))) return refus("sauverMoment", "Ce moment a déjà été supprimé.");
  debug("action", id ? "sauverMoment : modification" : "sauverMoment : ajout", { id, genre: m.genre, date: m.date, frequence: m.frequence });
  await enregistrerMoment({
    genre: m.genre, titre: texte(m.titre, 80), lieu: m.genre === "bloque" ? "" : texte(m.lieu, 80), lieuVisible: m.lieuVisible === true,
    date: m.date, debut: m.debut, fin: m.fin, frequence: m.frequence, jours, jusquau: repete && m.jusquau ? m.jusquau : null,
    sauts: repete && Array.isArray(m.sauts) ? m.sauts.filter(dateValide).slice(0, 400) : [], couleur: indice(m.couleur, PALETTE.length) ?? 0,
  }, id);
  revalidatePath("/admin");
  return "";
}

export async function effacerMoment(id: string) {
  await exigerAdmin();
  const existe = (await unMoment(id)) !== null;
  debug("action", "effacerMoment", { id, existe });
  if (existe) await supprimerMoment(id);
  revalidatePath("/admin");
}
