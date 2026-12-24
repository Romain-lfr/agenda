import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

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
  return c.length >= 10 && pareil(essai, c);
}

// La signature dépend du mot de passe : si tu le changes, tous les appareils sont déconnectés.
const signer = (expire: string) => createHmac("sha256", `agenda:${motDePasse()}`).update(expire).digest("hex");

export async function ouvrirSession() {
  const expire = String(Date.now() + DUREE * 1000);
  (await cookies()).set(COOKIE, `${expire}.${signer(expire)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DUREE,
  });
}
export const fermerSession = async () => { (await cookies()).delete(COOKIE); };

export async function estAdmin() {
  const [expire, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  return motDePasse() !== null && !!expire && !!sig && Number(expire) > Date.now() && pareil(sig, signer(expire));
}
export async function exigerAdmin() {
  if (!(await estAdmin())) redirect("/admin");
}
