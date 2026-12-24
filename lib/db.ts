import "server-only";
import { chrono, debug, decrire } from "./debug";
import type { Frequence, Genre, Moment, Nuit } from "./types";

type Ligne = Record<string, any>;
type Requete = (sql: string, params?: unknown[]) => Promise<Ligne[]>;

const SCHEMA = [
  `create table if not exists moments (
    id uuid primary key default gen_random_uuid(),
    genre text not null, titre text not null default '', lieu text not null default '',
    lieu_visible boolean not null default true,
    jour text not null, debut text not null, fin text not null,
    frequence text not null default 'jamais', jours text not null default '[]',
    jusquau text, sauts text not null default '[]', couleur integer not null default 0
  )`,
  `create table if not exists nuits (vendredi text primary key, lieu integer not null, texte text not null default '')`,
  `create table if not exists reglages (cle text primary key, valeur text not null)`,
  `create table if not exists essais (fenetre bigint primary key, n integer not null)`,
];

async function ouvrir(): Promise<Requete> {
  const url = process.env.DATABASE_URL;
  let q: Requete;
  const temps = chrono();
  debug("db", url ? "ouverture de Postgres (DATABASE_URL)" : "ouverture de la base locale .data/base");
  if (url) {
    const { Pool } = await import("pg");
    const { attachDatabasePool } = await import("@vercel/functions");
    const pool = new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 });
    pool.on("error", (e) => debug("db", "connexion inactive fermée", { erreur: decrire(e) })); // Neon ferme les connexions quand il s'endort
    attachDatabasePool(pool); // sur Vercel, ferme les connexions inactives avant la mise en pause
    q = async (sql, params) => (await pool.query(sql, params)).rows;
  } else {
    if (process.env.VERCEL) throw new Error("DATABASE_URL manque dans les variables d'environnement Vercel");
    const { mkdirSync } = await import("node:fs");
    mkdirSync(".data", { recursive: true });
    const { PGlite } = await import("@electric-sql/pglite");
    const base = await PGlite.create(".data/base");
    q = async (sql, params) => (await base.query<Ligne>(sql, params as any[])).rows;
  }
  for (const s of SCHEMA) await q(s).catch((e) => { debug("db", "création de table à réessayer", { erreur: decrire(e) }); return q(s); }); // deux premières visites en même temps
  debug("db", "base prête", { temps: temps() });
  return q;
}

const g = globalThis as unknown as { baseAgenda?: Promise<Requete> };
async function q(sql: string, params?: unknown[]) {
  g.baseAgenda ??= ouvrir().catch((e) => { g.baseAgenda = undefined; debug("db", "ouverture ratée", { erreur: decrire(e) }); throw e; });
  const requete = await g.baseAgenda;
  // Les paramètres ne sont pas affichés : ils contiennent les notes privées.
  const court = sql.replace(/\s+/g, " ").slice(0, 70), temps = chrono();
  try {
    const lignes = await requete(sql, params);
    debug("db", court, { lignes: lignes.length, temps: temps() });
    return lignes;
  } catch (e) {
    debug("db", `ÉCHEC ${court}`, { erreur: decrire(e), temps: temps() });
    throw e;
  }
}

const lire = (l: Ligne): Moment => ({
  id: l.id, genre: l.genre as Genre, titre: l.titre, lieu: l.lieu, lieuVisible: l.lieu_visible,
  date: l.jour, debut: l.debut, fin: l.fin, frequence: l.frequence as Frequence,
  jours: JSON.parse(l.jours), jusquau: l.jusquau, sauts: JSON.parse(l.sauts), couleur: l.couleur,
});

export const tousLesMoments = async () => (await q("select * from moments order by jour, debut")).map(lire);
export async function unMoment(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [l] = await q("select * from moments where id = $1", [id]);
  return l ? lire(l) : null;
}
export async function enregistrerMoment(m: Omit<Moment, "id">, id?: string) {
  const v = [m.genre, m.titre, m.lieu, m.lieuVisible, m.date, m.debut, m.fin, m.frequence, JSON.stringify(m.jours), m.jusquau, JSON.stringify(m.sauts), m.couleur];
  if (id) await q(`update moments set genre=$1, titre=$2, lieu=$3, lieu_visible=$4, jour=$5, debut=$6, fin=$7,
    frequence=$8, jours=$9, jusquau=$10, sauts=$11, couleur=$12 where id=$13`, [...v, id]);
  else await q(`insert into moments (genre, titre, lieu, lieu_visible, jour, debut, fin, frequence, jours, jusquau, sauts, couleur)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, v);
}
export const supprimerMoment = (id: string) => q("delete from moments where id = $1", [id]);

export async function nuitDu(vendredi: string): Promise<Nuit | null> {
  const [l] = await q("select lieu, texte from nuits where vendredi = $1", [vendredi]);
  return l ? { lieu: l.lieu, texte: l.texte } : null;
}
export async function choisirNuit(vendredi: string, n: Nuit | null) {
  if (!n) await q("delete from nuits where vendredi = $1", [vendredi]);
  else await q(`insert into nuits (vendredi, lieu, texte) values ($1,$2,$3)
    on conflict (vendredi) do update set lieu = excluded.lieu, texte = excluded.texte`, [vendredi, n.lieu, n.texte]);
}

export async function reglage<T>(cle: string): Promise<T | null> {
  const [l] = await q("select valeur from reglages where cle = $1", [cle]);
  return l ? JSON.parse(l.valeur) : null;
}
export const regler = (cle: string, valeur: unknown) =>
  q("insert into reglages (cle, valeur) values ($1,$2) on conflict (cle) do update set valeur = excluded.valeur", [cle, JSON.stringify(valeur)]);

/** Compte un essai de mot de passe et renvoie le total sur les 15 dernières minutes environ. */
export async function compterEssai(fenetre: number): Promise<number> {
  await q("delete from essais where fenetre < $1", [fenetre]);
  const [l] = await q("insert into essais (fenetre, n) values ($1, 1) on conflict (fenetre) do update set n = essais.n + 1 returning n", [fenetre]);
  return l.n;
}
export const oublierEssais = () => q("delete from essais");
