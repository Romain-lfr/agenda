"use client";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { changerCouleurLieu, changerNuit, connexion } from "@/app/admin/actions";
import { LIEUX, PALETTE } from "@/lib/config";
import { debug, decrire } from "@/lib/debug";
import type { Nuit } from "@/lib/types";
import { Fleche } from "./icones";

export function Connexion() {
  const [erreur, action, attente] = useActionState(connexion, null);
  return (
    <main className="page etroit" style={{ justifyContent: "center" }}>
      <form action={action} className="pile">
        <h1>Mon agenda</h1>
        <label className="champ">Mot de passe<input name="motdepasse" type="password" autoComplete="current-password" required /></label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="bouton" disabled={attente}>Se connecter</button>
      </form>
    </main>
  );
}

export function CopierLien({ chemin }: { chemin: string }) {
  const [etat, setEtat] = useState("Copier le lien à partager");
  const copier = async () => {
    const url = location.origin + chemin;
    try { await navigator.clipboard.writeText(url); setEtat("Lien copié"); debug("ecran", "lien copié"); }
    catch (e) { debug("ecran", "copie impossible, on affiche le lien", { erreur: decrire(e) }); setEtat(url); }
  };
  return <button className="lien souligne" onClick={copier} style={{ overflowWrap: "anywhere", textAlign: "left" }} aria-live="polite">{etat}</button>;
}

type DorsProps = { vendredi: string; nuit: Nuit | null; couleurs: number[]; titre: string; dates: string; avant: string; apres: string };

export function Dors({ vendredi, nuit, couleurs: init, titre, dates, avant, apres }: DorsProps) {
  const [lieu, setLieu] = useState<number | null>(nuit?.lieu ?? null);
  const [autre, setAutre] = useState(nuit?.texte ?? "");
  const [garde, setGarde] = useState(nuit?.texte ?? "");
  const [couleurs, setCouleurs] = useState(init);
  const [erreur, setErreur] = useState(false);
  const [attente, lancer] = useTransition();
  const c = lieu === null ? { bg: "#F1EEEA", fg: "#17130F" } : PALETTE[couleurs[lieu]];
  const clair = c.fg !== "#FFFFFF";

  // On change l'écran tout de suite et on revient en arrière si l'enregistrement rate.
  const essayer = (faire: () => Promise<void>, annuler: () => void) => lancer(async () => {
    setErreur(false);
    try { await faire(); } catch (e) { debug("ecran", "enregistrement raté, retour en arrière", { erreur: decrire(e) }); annuler(); setErreur(true); }
  });
  const choisir = (i: number) => {
    const avantClic = lieu, neuf = i === lieu ? null : i;
    debug("ecran", "choix du lieu", { vendredi, avant: avantClic, apres: neuf });
    setLieu(neuf);
    essayer(() => changerNuit(vendredi, neuf, autre), () => setLieu(avantClic));
  };
  const colorer = (i: number) => {
    if (lieu === null) return;
    const avantClic = couleurs;
    debug("ecran", "choix de la couleur", { lieu, couleur: i });
    setCouleurs(couleurs.map((v, j) => (j === lieu ? i : v)));
    essayer(() => changerCouleurLieu(lieu, i), () => setCouleurs(avantClic));
  };

  return (
    <section className="dors" style={{ background: c.bg, color: c.fg }}>
      <div className="rang">
        <div><h2>{titre}</h2><p style={{ fontSize: 15, marginTop: 4 }}>{dates}</p></div>
        <div style={{ display: "flex", gap: 6, color: "#17130F" }}>
          <Link className="carre" style={{ background: "#fff" }} href={avant} scroll={false} aria-label="Week-end précédent"><Fleche sens="gauche" /></Link>
          <Link className="carre" style={{ background: "#fff" }} href={apres} scroll={false} aria-label="Week-end suivant"><Fleche sens="droite" /></Link>
        </div>
      </div>
      <div className="deux" style={{ marginTop: 14 }}>
        {LIEUX.map((nom, i) => {
          const on = i === lieu;
          return (
            <button key={nom} className="lieu" aria-pressed={on} disabled={attente} onClick={() => choisir(i)}
              style={on ? { background: "#fff", color: "#17130F" } : { background: clair ? "rgba(0,0,0,.08)" : "rgba(0,0,0,.24)", color: c.fg, ...(c.bg === "#17130F" && { background: "#3C3631" }) }}>
              <i style={{ background: on || lieu === null ? PALETTE[couleurs[i]].bg : c.fg }} />{nom}
            </button>
          );
        })}
      </div>
      {lieu === 3 && (
        <form style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "flex-end" }}
          onSubmit={(e) => { e.preventDefault(); essayer(async () => { await changerNuit(vendredi, 3, autre); setGarde(autre); }, () => {}); }}>
          <label className="champ" style={{ flex: 1 }}>C’est où ?
            <input value={autre} maxLength={60} onChange={(e) => setAutre(e.target.value)} placeholder="Chez un pote, à l’hôtel…" style={{ color: "#17130F" }} />
          </label>
          <button className="bouton petit" style={{ minHeight: 50 }} disabled={attente || autre === garde}>{autre === garde && garde ? "OK" : "Valider"}</button>
        </form>
      )}
      {lieu !== null && (
        <div className="rang" style={{ marginTop: 14 }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>Couleur</span>
          <div className="pastilles">
            {PALETTE.map((p, i) => (
              <button key={p.nom} className="pastille" aria-label={p.nom} aria-pressed={i === couleurs[lieu]} disabled={attente} onClick={() => colorer(i)}>
                <i style={{ background: p.bg, borderColor: i === couleurs[lieu] ? c.fg : "rgba(255,255,255,.35)" }} />
              </button>
            ))}
          </div>
        </div>
      )}
      {erreur && <p role="alert" style={{ marginTop: 10, fontWeight: 700 }}>Pas enregistré. Vérifie ta connexion et réessaie.</p>}
    </section>
  );
}
