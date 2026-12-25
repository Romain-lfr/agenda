// Une date est toujours une chaîne "AAAA-MM-JJ" à l'heure de Paris, une heure est en minutes depuis minuit.
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export const enNombre = (d: string) => Date.parse(d + "T00:00:00Z") / 864e5;
export const enDate = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export const plus = (d: string, n: number) => enDate(enNombre(d) + n);
/** 0 = lundi, 6 = dimanche */
export const jourSemaine = (d: string) => (enNombre(d) + 3) % 7;
export const lundi = (d: string) => plus(d, -jourSemaine(d));
export const vendredi = (d: string) => plus(lundi(d), 4);

export function dateValide(d: unknown): d is string {
  return typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(enNombre(d)) && enDate(enNombre(d)) === d;
}
export const heureValide = (h: unknown): h is string => typeof h === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

export const enMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** 495 devient "08:15", 1620 (3h le lendemain) devient "03:00" */
export const enHorloge = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** 495 devient "8h15", 1620 (3h le lendemain) devient "3h" */
export function heure(min: number) {
  const m = min % 1440;
  const reste = m % 60;
  return Math.floor(m / 60) + "h" + (reste ? String(reste).padStart(2, "0") : "");
}

const FORMAT = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});
export function aParis(instant: Date) {
  const [date, h] = FORMAT.format(instant).split(" ");
  return { date, min: enMinutes(h) };
}
export const aujourdhui = () => aParis(new Date()).date;

const num = (d: string) => { const n = Number(d.slice(8)); return n === 1 ? "1er" : String(n); };
export const mois = (d: string) => MOIS[Number(d.slice(5, 7)) - 1];
export const nomJour = (i: number) => JOURS[i];
export const jourCourt = (d: string) => { const j = JOURS[jourSemaine(d)]; return j[0].toUpperCase() + j.slice(1, 3); };
export const jourLong = (d: string) => { const j = JOURS[jourSemaine(d)]; return `${j[0].toUpperCase()}${j.slice(1)} ${num(d)} ${mois(d)}`; };
export function intervalle(a: string, b: string) {
  return mois(a) === mois(b) ? `du ${num(a)} au ${num(b)} ${mois(b)}` : `du ${num(a)} ${mois(a)} au ${num(b)} ${mois(b)}`;
}
