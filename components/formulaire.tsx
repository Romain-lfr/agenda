"use client";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import { effacerMoment, sauverMoment } from "@/app/admin/actions";
import { PALETTE, TEINTES } from "@/lib/config";
import { dateValide, heure, heureValide, jourLong, jourSemaine, nomJour, plus } from "@/lib/dates";
import { debug, decrire } from "@/lib/debug";
import { duree, enBloc, occurrences, phraseRepetition } from "@/lib/moments";
import type { Frequence, Genre, Moment } from "@/lib/types";

const GENRES: [Genre, string, string][] = [["bloque", "Bloqué", "Réviser, dormir…"], ["soiree", "Soirée", "Soirée"], ["perso", "Perso", "Sport, ciné…"]];
const FREQUENCES: [Frequence, string, string][] = [["jamais", "Jamais", "Jamais"], ["semaine", "Semaine", "Chaque semaine"], ["2semaines", "2 sem.", "Toutes les 2 semaines"], ["mois", "Mois", "Chaque mois"]];

export function Formulaire({ id, initial, aujourdhui }: { id?: string; initial: Omit<Moment, "id">; aujourdhui?: string }) {
  const [m, setM] = useState(initial);
  const [erreur, setErreur] = useState("");
  const [sur, setSur] = useState(false);
  const [attente, lancer] = useTransition();
  const mettre = (x: Partial<typeof m>) => setM((v) => ({ ...v, ...x }));
  const repete = m.frequence !== "jamais", hebdo = m.frequence === "semaine" || m.frequence === "2semaines";
  const complet = dateValide(m.date) && heureValide(m.debut) && heureValide(m.fin);
  const public_ = complet ? enBloc({ ...m, id: "" }, m.date) : null;
  const teinte = m.genre === "perso" ? PALETTE[m.couleur] : TEINTES[m.genre];

  // Les prochaines dates d'une série, pour en sauter une sans toucher au reste.
  const debut = aujourdhui && aujourdhui > m.date ? aujourdhui : m.date;
  const prochaines = id && repete && complet ? occurrences({ ...m, id: "", sauts: [] }, debut, plus(debut, 400)).slice(0, 6) : [];

  const envoyer = (faire: () => Promise<string | void>) => lancer(async () => {
    debug("ecran", "envoi du formulaire", { id, genre: m.genre, frequence: m.frequence });
    try {
      const refus = (await faire()) || "";
      if (refus) debug("ecran", "refusé par le serveur", { refus });
      setErreur(refus);
    }
    catch (e) { unstable_rethrow(e); debug("ecran", "envoi raté", { erreur: decrire(e) }); setErreur("Pas enregistré. Vérifie ta connexion et réessaie."); }
  });

  return (
    <main className="page etroit">
      <Link className="lien" href="/admin" style={{ alignSelf: "flex-start" }}>Annuler</Link>
      <h1 style={{ fontSize: 32, margin: "2px 0 16px" }}>{id ? "Modifier" : "Ajouter"} un moment</h1>
      <form className="pile" style={{ flex: 1 }} onSubmit={(e) => { e.preventDefault(); envoyer(() => sauverMoment(m, id)); }}>
        <div className="choix gros" role="group" aria-label="Type de moment" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {GENRES.map(([g, nom]) => (
            <button type="button" key={g} aria-pressed={g === m.genre} onClick={() => mettre({ genre: g })} style={g === m.genre ? { background: teinte.bg, color: teinte.fg } : undefined}>{nom}</button>
          ))}
        </div>
        <label className="champ">{m.genre === "bloque" ? "Note pour moi (jamais montrée)" : "Titre"}
          <input value={m.titre} maxLength={80} placeholder={GENRES.find(([g]) => g === m.genre)![2]} onChange={(e) => mettre({ titre: e.target.value })} />
        </label>
        {m.genre !== "bloque" && <>
          <label className="champ">Lieu
            <input value={m.lieu} maxLength={80} placeholder="Rennes, chez un pote…" onChange={(e) => mettre({ lieu: e.target.value })} />
          </label>
          <label className="coche"><input type="checkbox" checked={m.lieuVisible} onChange={(e) => mettre({ lieuVisible: e.target.checked })} />Les autres voient le lieu</label>
        </>}
        {m.genre === "perso" && (
          <div className="rang"><span className="champ">Couleur</span>
            <div className="pastilles">{PALETTE.map((p, i) => (
              <button type="button" key={p.nom} className="pastille" aria-label={p.nom} aria-pressed={i === m.couleur} onClick={() => mettre({ couleur: i })}>
                <i style={{ background: p.bg, borderColor: "#fff", boxShadow: i === m.couleur ? "0 0 0 3px #17130F" : "none" }} />
              </button>))}
            </div>
          </div>
        )}
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: repete ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)" }}>
          <label className="champ">{repete ? "À partir du" : "Jour"}
            <input type="date" required value={m.date} onChange={(e) => mettre({ date: e.target.value, ...(dateValide(e.target.value) && m.jours.length <= 1 && { jours: [jourSemaine(e.target.value)] }) })} />
          </label>
          {repete && <label className="champ">Jusqu’au (facultatif)
            <input type="date" value={m.jusquau ?? ""} min={m.date} onChange={(e) => mettre({ jusquau: e.target.value || null })} />
          </label>}
        </div>
        <div className="deux" style={{ gap: 10 }}>
          <label className="champ">Début<input type="time" required value={m.debut} onChange={(e) => mettre({ debut: e.target.value })} /></label>
          <label className="champ">Fin<input type="time" required value={m.fin} onChange={(e) => mettre({ fin: e.target.value })} /></label>
        </div>
        <div>
          <div className="champ" id="repeter">Répéter</div>
          <div className="choix" role="group" aria-labelledby="repeter" style={{ marginTop: 6, gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            {FREQUENCES.map(([f, nom, long]) => <button type="button" key={f} aria-label={long} aria-pressed={f === m.frequence} onClick={() => mettre({ frequence: f })}>{nom}</button>)}
          </div>
        </div>
        {hebdo && (
          <div className="choix" role="group" aria-label="Jours répétés" style={{ gap: 4, gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
            {[0, 1, 2, 3, 4, 5, 6].map((j) => {
              const on = m.jours.includes(j);
              const suite = on ? m.jours.filter((x) => x !== j) : [...m.jours, j].sort();
              return <button type="button" key={j} aria-label={nomJour(j)} aria-pressed={on} onClick={() => suite.length && mettre({ jours: suite })}>{nomJour(j)[0].toUpperCase()}</button>;
            })}
          </div>
        )}
        {prochaines.length > 0 && (
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="champ">Prochaines dates : décoche pour en sauter une</legend>
            {prochaines.map((d) => (
              <label key={d} className="coche"><input type="checkbox" checked={!m.sauts.includes(d)}
                onChange={(e) => mettre({ sauts: e.target.checked ? m.sauts.filter((x) => x !== d) : [...m.sauts, d] })} />{jourLong(d)}</label>
            ))}
          </fieldset>
        )}
        <div style={{ marginTop: "auto" }}>
          <div className="champ">Ce que les autres verront</div>
          <div className="apercu" style={{ background: teinte.bg, color: teinte.fg }}>
            <strong>{public_?.titre ?? "Choisis un jour et une heure"}</strong>
            {public_ && <>
              <div>{heure(public_.debut)} à {heure(duree(m)[1])}{public_.fin > 1440 && " le lendemain"}{m.genre !== "bloque" && m.lieuVisible && m.lieu && `, ${m.lieu}`}</div>
              {repete && <div>{phraseRepetition(m)}</div>}
            </>}
          </div>
        </div>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button className="bouton" disabled={attente}>Enregistrer</button>
        {id && <button type="button" className="bouton clair" disabled={attente}
          onClick={() => (sur ? envoyer(() => effacerMoment(id)) : setSur(true))}>
          {sur ? (repete ? "Oui, supprimer toute la série" : "Oui, supprimer") : "Supprimer"}</button>}
      </form>
    </main>
  );
}
