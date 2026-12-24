import { GROUPE, NOMS_COURTS, SIGLES, TEINTES } from "./config";
import { aParis, enMinutes, heure } from "./dates";
import { chrono, debug } from "./debug";
import type { Bloc } from "./types";

type Cours = { date: string; debut: number; fin: number; titre: string; salle: string; autonomie: boolean };

const texte = (v: string) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim();

function lireDate(v: string) {
  const m = v.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)?(Z)?$/);
  if (!m) return null; // un événement « toute la journée » n'est pas un cours
  const [, a, mo, j, h, mi, , utc] = m;
  if (utc) return aParis(new Date(`${a}-${mo}-${j}T${h}:${mi}:00Z`));
  return { date: `${a}-${mo}-${j}`, min: enMinutes(`${h}:${mi}`) };
}

/** Sépare "Administration BD TD Noté 3D I" en nom, type, noté, année et groupes. Sans groupe, "3I" ou "3 I" vise toute l'année. */
function decouper(resume: string) {
  const m = resume.match(/^(.*?)\s+(CM|TD|TP|DS)(\s+[Nn]ot[ée])?\s+(\d)\s*(?:I|((?:[A-Z]\d?)+?)\s*I?)\s*$/);
  if (m) return { nom: m[1], type: m[2], note: !!m[3], annee: m[4], groupes: m[5] ?? "" };
  // "DS RECO 3B2CD I" : le type n'est pas juste avant le groupe, on exige alors le "I" final.
  const n = resume.match(/^(.*?)\s+(\d)\s*(?:I|((?:[A-Z]\d?)+?)\s+I)\s*$/);
  return n && { nom: n[1], type: "", note: false, annee: n[2], groupes: n[3] ?? "" };
}

/** "3D I", "3B2CD I" ou "3I" concernent-ils le 3D2 ? Si on ne sait pas lire le groupe, on garde le cours. */
export function pourMonGroupe(resume: string, groupe = GROUPE) {
  const d = decouper(resume);
  if (!d) return true;
  if (d.annee !== groupe[0]) return false;
  const vises: string[] = d.groupes.match(/[A-Z]\d?/g) ?? [];
  return !vises.length || vises.includes(groupe.slice(1)) || vises.includes(groupe[1]);
}

/** "BD CTHI" devient "BD" : le code du prof ne doit pas partir chez les visiteurs. */
function sansProf(nom: string) {
  const mots = nom.split(/\s+/);
  while (mots.length > 1 && /^[A-Z]{4}([/+,-][A-Z]{4})*$/.test(mots.at(-1)!) && !SIGLES.includes(mots.at(-1)!)) mots.pop();
  return mots.join(" ");
}

/** "R6.C.05 Administration BD TD 3D I" devient "Administration BD" */
export function titrePropre(resume: string) {
  const d = decouper(resume);
  const base = (d ? sansProf(d.nom) : resume).replace(/^(?:R|S|SA[éÉeE])\d+(?:\.[A-Z])?(?:\.\d+)?\s+(?:\(R[\d.A-Z]+\)\s+)?/, "").trim() || resume.trim();
  return `${d?.type === "DS" ? "DS " : ""}${base}${d?.note ? " noté" : ""}`;
}

export function lireIcs(ics: string): Cours[] {
  const lignes = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const cours: Cours[] = [];
  let e: Record<string, string> | null = null;
  const ecartes = { annules: 0, datesIllisibles: 0, autreGroupe: 0 };
  for (const l of lignes) {
    if (l === "BEGIN:VEVENT") e = {};
    else if (l === "END:VEVENT" && e) {
      const a = lireDate(e.DTSTART ?? ""), b = lireDate(e.DTEND ?? "");
      const resume = texte(e.SUMMARY ?? "Cours");
      if (a && b && e.STATUS !== "CANCELLED" && a.date === b.date && b.min > a.min && pourMonGroupe(resume)) {
        const autonomie = /autonomie/i.test(resume);
        let titre = titrePropre(resume);
        if (autonomie) titre = `${titre.replace(/\s*autonomie\s*/i, " ").trim() || "Travail"} en autonomie`;
        const salle = texte(e.LOCATION ?? "").replace(/^B\d+ - (Amphi \d+).*$/, "$1");
        cours.push({ date: a.date, debut: a.min, fin: b.min, titre, salle, autonomie });
      } else if (e.STATUS === "CANCELLED") ecartes.annules++;
      else if (!a || !b || a.date !== b.date || b.min <= a.min) ecartes.datesIllisibles++;
      else ecartes.autreGroupe++;
      e = null;
    } else if (e) {
      const m = l.match(/^([A-Z-]+)(?:;[^:]*)?:(.*)$/);
      if (m) e[m[1]] = m[2];
    }
  }
  debug("ade", "calendrier lu", { lignes: lignes.length, gardes: cours.length, ...ecartes });
  return cours.sort((x, y) => x.date.localeCompare(y.date) || x.debut - y.debut);
}

function nomCourt(titre: string) {
  const c = NOMS_COURTS.find(([long]) => titre.includes(long))?.[1] ?? titre.split(" ")[0].slice(0, 8);
  return titre.startsWith("DS ") ? `DS ${c}` : c;
}

/** Transforme les cours en blocs et ajoute midi et les pauses entre deux cours du même jour. */
export function blocsCours(cours: Cours[]): Bloc[] {
  const blocs: Bloc[] = [];
  const pause = (date: string, debut: number, fin: number, titre: string) =>
    blocs.push({ date, debut, fin, titre, court: titre === "Midi" ? titre : "", detail: "", ...TEINTES.pause, petit: true });

  let date = "", finPrec = 0;
  for (const c of cours) {
    if (c.date === date) {
      const trou = c.debut - finPrec;
      if (trou > 0 && trou <= 30) pause(date, finPrec, c.debut, "Pause");
      else if (finPrec <= 750 && c.debut >= 810) pause(date, 750, 810, "Midi"); // 12h30 à 13h30
      else {
        const a = Math.max(finPrec, 720), b = Math.min(c.debut, 840);
        if (b - a >= 45) pause(date, a, b, "Midi");
      }
      finPrec = Math.max(finPrec, c.fin);
    } else { date = c.date; finPrec = c.fin; }
    blocs.push({
      date, debut: c.debut, fin: c.fin, titre: c.titre, court: nomCourt(c.titre),
      detail: `Jusqu’à ${heure(c.fin)}${c.salle ? `, ${c.salle}` : ""}`,
      ...(c.autonomie ? TEINTES.autonomie : TEINTES.cours), petit: false,
    });
  }
  return blocs;
}

export async function telecharger(url: string): Promise<string> {
  const temps = chrono();
  debug("ade", "téléchargement du calendrier");
  const r = await fetch(url.replace(/^webcal:/, "https:"), { signal: AbortSignal.timeout(8000), cache: "no-store" });
  debug("ade", "réponse reçue", { statut: r.status, type: r.headers.get("content-type"), temps: temps() });
  if (!r.ok) throw new Error(`ADE a répondu ${r.status}`);
  const t = await r.text();
  debug("ade", "contenu reçu", { caracteres: t.length, temps: temps() });
  if (!t.includes("BEGIN:VCALENDAR")) throw new Error("Le lien ADE ne renvoie pas un calendrier iCal");
  return t;
}
