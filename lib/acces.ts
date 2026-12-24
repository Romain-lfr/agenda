import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { debug } from "./debug";

const COOKIE = "agenda_admin";
const DUREE = 60 * 24 * 3600; // 60 jours

const pareil = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export function motDePasse() {
  const m = process.env.ADMIN_PASSWORD ?? "";
  return m.length >= 10 ? m : null;
}
export const bonMotDePasse = (essai: string) => { const m = motDePasse(); return m !== null && pareil(essai, m); };
export function bonCode(essai: string) {
  const c = process.env.VIEW_CODE ?? "";
  const ok = c.length >= 10 && pareil(essai, c);
  if (!ok) debug("acces", c.length < 10 ? "lien partagé refusé : VIEW_CODE absent ou trop court" : "lien partagé refusé : mauvais code");
  return ok;
}

// La signature dépend du mot de passe : si tu le changes, tous les appareils sont déconnectés.
const signer = (expire: string) => createHmac("sha256", `agenda:${motDePasse()}`).update(expire).digest("hex");

export async function ouvrirSession() {
  const expire = String(Date.now() + DUREE * 1000);
  (await cookies()).set(COOKIE, `${expire}.${signer(expire)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DUREE,
  });
  debug("acces", "session admin ouverte", { expire: new Date(Number(expire)).toISOString() });
}
export const fermerSession = async () => { (await cookies()).delete(COOKIE); debug("acces", "session admin fermée"); };

export async function estAdmin() {
  const [expire, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  const refus = motDePasse() === null ? "ADMIN_PASSWORD absent ou trop court"
    : !expire || !sig ? "pas de cookie de session"
    : !(Number(expire) > Date.now()) ? "session expirée"
    : !pareil(sig, signer(expire)) ? "signature invalide (mot de passe changé ?)" : null;
  debug("acces", refus ? `admin refusé : ${refus}` : "admin reconnu");
  return refus === null;
}
export async function exigerAdmin() {
  if (!(await estAdmin())) redirect("/admin");
}
