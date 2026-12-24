import type { Instrumentation } from "next";
import { debug, decrire, masquer } from "./lib/debug";

const etat = (v: string | undefined, min = 1) => (!v ? "absent" : v.length < min ? `trop court (${min} caractères minimum)` : "ok");

export function register() {
  debug("config", "serveur démarré", {
    ADMIN_PASSWORD: etat(process.env.ADMIN_PASSWORD, 10),
    VIEW_CODE: etat(process.env.VIEW_CODE, 10),
    ADE_ICS_URL: etat(process.env.ADE_ICS_URL),
    DATABASE_URL: process.env.DATABASE_URL ? "ok" : "absent, base locale .data",
  });
}

export const onRequestError: Instrumentation.onRequestError = (e, requete, contexte) => {
  const digest = typeof e === "object" && e !== null && "digest" in e ? String(e.digest) : undefined;
  debug("erreur", decrire(e), { requete: `${requete.method} ${masquer(requete.path)}`, route: contexte.routePath, type: contexte.routeType, digest });
};
