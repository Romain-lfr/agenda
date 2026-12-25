"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type PointerEvent as Pointeur } from "react";
import { effacerMoment, sauverMoment } from "@/app/admin/actions";
import { PALETTE, TEINTES } from "@/lib/config";
import { deplacer, etirer, FENETRE, fenetre, PAS, poser, tracer, type Creneau } from "@/lib/creneau";
import { dateValide, enHorloge, heure, intervalle, jourCourt, jourLong, jourSemaine, lundi, nomJour, plus } from "@/lib/dates";
import { debug, decrire } from "@/lib/debug";
import { placer } from "@/lib/grille";
import { duree, enBloc, occurrences, phraseRepetition } from "@/lib/moments";
import type { Bloc, Frequence, Genre, Moment } from "@/lib/types";
import { Glisser } from "./glisser";
import { Fleche } from "./icones";

const PX = 40; // hauteur d'une heure
const FIN = 28; // la grille ne s'étend jamais au-delà de 4h du matin

type Champs = Omit<Moment, "id">;
/** Le moment en cours d'ajout ou de modification. `ancre` est la date touchée dans la semaine. */
type Brouillon = { id?: string; m: Champs; initial: Champs; ancre: string };
type Case = Bloc & { id?: string };

const GENRES: [Genre, string, string][] = [["bloque", "Bloqué", "Réviser, dormir…"], ["soiree", "Soirée", "Soirée"], ["perso", "Perso", "Sport, ciné…"]];
const FREQUENCES: [Frequence, string, string][] = [["jamais", "Jamais", "Jamais"], ["semaine", "Semaine", "Chaque semaine"], ["2semaines", "2 sem.", "Toutes les 2 semaines"], ["mois", "Mois", "Chaque mois"]];

const horaire = ([a, b]: Creneau) => ({ debut: enHorloge(a), fin: enHorloge(b) });
const ouvrirMoment = ({ id, ...m }: Moment, ancre: string): Brouillon => ({ id, m, initial: m, ancre });
const modifie = (b: Brouillon) => (b.id ? JSON.stringify(b.m) !== JSON.stringify(b.initial) : !!(b.m.titre || b.m.lieu));

type Props = { lun: string; jour: string; cours: Bloc[]; moments: Moment[]; ouvrir?: string };

export function Planning({ lun, jour, cours, moments, ouvrir }: Props) {
  const router = useRouter();
  const dim = plus(lun, 6);
  const depuisLien = () => {
    const m = moments.find((x) => x.id === ouvrir);
    return m ? ouvrirMoment(m, occurrences(m, lun, dim)[0] ?? m.date) : null;
  };
  const [b, setB] = useState<Brouillon | null>(depuisLien);
  const [vu, setVu] = useState(ouvrir);
  const [info, setInfo] = useState("");
  const [avant, setAvant] = useState(false);
  const [apres, setApres] = useState(false);
  if (ouvrir !== vu) { setVu(ouvrir); if (ouvrir) setB(depuisLien()); }

  const grille = useRef<HTMLDivElement>(null);
  const trace = useRef<{ date: string; min: number; x: number; y: number; bouge: boolean } | null>(null);
  const prise = useRef<{ quoi: "debut" | "fin" | "tout"; ecart: number } | null>(null);

  const dates = Array.from({ length: 7 }, (_, i) => plus(lun, i));
  const places = b ? occurrences({ ...b.m, id: "" }, lun, dim) : [];
  const actif = b && (places.includes(b.ancre) ? b.ancre : places[0]);
  const creneau = b && duree(b.m);
  const serie = !!b?.id && b.initial.frequence !== "jamais";

  const cases: Case[] = [
    ...cours,
    ...moments.filter((m) => m.id !== b?.id).flatMap((m) => occurrences(m, lun, dim).map((d) => ({
      ...enBloc(m, d), id: m.id, titre: m.titre || enBloc(m, d).titre, // ici c'est ta vue : tu vois tes notes
    }))),
  ];
  const auto = fenetre(cases, places.length ? creneau : null, FIN);
  const h0 = avant ? 0 : auto[0], h1 = apres ? Math.max(24, auto[1]) : auto[1];
  const y = (min: number) => (min / 60 - h0) * PX;
  const haut = (a: number, z: number) => Math.max(14, y(Math.min(z, h1 * 60)) - y(a) - 1);

  // Garde le créneau visible au-dessus du panneau quand il s'ouvre.
  const ouvert = b !== null;
  useEffect(() => {
    if (!ouvert) return;
    const zone = document.querySelector(".choisi")?.getBoundingClientRect(), panneau = document.querySelector(".panneau")?.getBoundingClientRect();
    if (!zone || !panneau) return;
    const cache = zone.bottom - (panneau.top - 24);
    if (zone.top < 90) window.scrollBy({ top: zone.top - 90 });
    else if (cache > 0 && panneau.left < zone.right) window.scrollBy({ top: Math.min(cache, zone.top - 90) });
  }, [ouvert, b?.id]);

  const fermer = (message = "") => {
    setB(null); setInfo(message);
    if (ouvrir) router.replace(`/admin?w=${lun}`, { scroll: false });
  };
  /** Pose un nouveau créneau, ou déplace celui qu'on est en train d'ajouter. */
  const placerA = (date: string, c: Creneau) => {
    if (b?.id) return; // un moment existant se déplace en le tirant, pas en touchant ailleurs
    setInfo("");
    if (b) return setB({ ...b, ancre: date, m: { ...b.m, ...horaire(c), date, jours: b.m.jours.length <= 1 ? [jourSemaine(date)] : b.m.jours } });
    const m: Champs = {
      genre: c[0] >= 1080 ? "soiree" : "bloque", titre: "", lieu: "", lieuVisible: true, date, ...horaire(c),
      frequence: "jamais", jours: [jourSemaine(date)], jusquau: null, sauts: [], couleur: 0,
    };
    debug("ecran", "nouveau créneau", { date, ...horaire(c) });
    setB({ m, initial: m, ancre: date });
  };
  const choisir = (id: string, date: string) => {
    const m = moments.find((x) => x.id === id);
    if (!m || (b && modifie(b))) return; // on ne perd pas ce qui est en train d'être écrit
    setInfo("");
    setB(ouvrirMoment(m, date));
  };

  // Position du doigt ou de la souris dans la semaine.
  const ou = (e: { clientX: number; clientY: number }) => {
    const r = grille.current!.getBoundingClientRect(), col = grille.current!.querySelector(".colonne")!.getBoundingClientRect();
    const i = Math.floor((e.clientX - col.left) / ((r.right - col.left) / 7));
    return { date: dates[Math.min(6, Math.max(0, i))], min: Math.min(FIN * 60, Math.max(h0 * 60, (e.clientY - r.top) / PX * 60 + h0 * 60)) };
  };
  const enfonce = (e: Pointeur) => {
    trace.current = null;
    if (e.pointerType !== "mouse" || e.button !== 0 || b?.id || (e.target as Element).closest("button, .choisi")) return;
    trace.current = { ...ou(e), x: e.clientX, y: e.clientY, bouge: false };
  };
  const glisse = (e: Pointeur) => {
    const t = trace.current;
    if (!t || !(e.buttons & 1)) return;
    if (!t.bouge && Math.abs(e.clientY - t.y) < 6) return;
    if (!t.bouge) { t.bouge = true; grille.current!.setPointerCapture(e.pointerId); }
    placerA(t.date, tracer(t.min, ou(e).min));
  };
  const touche = (e: React.MouseEvent) => {
    if (trace.current?.bouge) { trace.current = null; return; }
    if ((e.target as Element).closest("button, .choisi")) return;
    const { date, min } = ou(e);
    placerA(date, poser(min));
  };

  // Tirer le créneau choisi ou ses poignées.
  const saisir = (quoi: "debut" | "fin" | "tout") => (e: Pointeur) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    prise.current = { quoi, ecart: ou(e).min - creneau![quoi === "fin" ? 1 : 0] };
  };
  const tirer = (e: Pointeur) => {
    const p = prise.current;
    if (!p || !b || !creneau) return;
    e.stopPropagation();
    const { date, min } = ou(e), cible = min - p.ecart;
    const c = p.quoi === "tout" ? deplacer(creneau, Math.max(h0 * 60, cible)) : etirer(creneau, p.quoi, Math.max(h0 * 60, cible));
    const bouge = p.quoi === "tout" && !serie && b.m.frequence === "jamais" && date !== b.ancre;
    setB({ ...b, ...(bouge && { ancre: date }), m: { ...b.m, ...horaire(c), ...(bouge && { date, jours: [jourSemaine(date)] }) } });
  };
  const lacher = () => { prise.current = null; };
  const gestes = { onPointerMove: tirer, onPointerUp: lacher, onPointerCancel: lacher };

  return (
    <section className="section" style={ouvert ? { paddingBottom: "60dvh" } : undefined}>
      <div className="rang">
        <div>
          <h2>Ma semaine</h2>
          <p className="doux">{intervalle(lun, dim).replace(/^d/, "D")}</p>
        </div>
        <nav aria-label="Changer de semaine" style={{ display: "flex", gap: 8 }}>
          <Link className="carre" aria-label="Semaine précédente" href={`/admin?w=${plus(lun, -7)}`} scroll={false} prefetch={false}><Fleche sens="gauche" /></Link>
          <Link className="carre" aria-label="Semaine suivante" href={`/admin?w=${plus(lun, 7)}`} scroll={false} prefetch={false}><Fleche sens="droite" /></Link>
        </nav>
      </div>
      {lun !== lundi(jour) && <Link className="lien souligne" href="/admin" scroll={false} prefetch={false}>Revenir à cette semaine</Link>}
      <p className="doux" role="status">{info || "Touche un créneau pour ajouter un moment, ou un moment pour le modifier. Glisse sur le côté pour changer de semaine."}</p>

      <Glisser semaine={lun} avant={`/admin?w=${plus(lun, -7)}`} apres={`/admin?w=${plus(lun, 7)}`} bloque={ouvert}>
      <div className="sept tete">
        <span />
        {dates.map((d) => (
          <button type="button" key={d} aria-label={`Ajouter un moment ${jourLong(d).toLowerCase()}`} aria-current={d === jour ? "date" : undefined} onClick={() => placerA(d, creneau ?? poser(1080))}>
            {jourCourt(d)}<strong>{Number(d.slice(8))}</strong>
          </button>
        ))}
      </div>
      {(avant || h0 > 0) && <button type="button" className="etendre" aria-expanded={avant} onClick={() => setAvant(!avant)}>{avant ? `Cacher avant ${FENETRE[0]}h` : `Voir avant ${h0}h`}</button>}
      <div className="sept toucher" ref={grille} style={{ height: (h1 - h0) * PX }} onPointerDown={enfonce} onPointerMove={glisse} onClick={touche}>
        <div className="heures">{Array.from({ length: Math.ceil((h1 - h0) / 2) }, (_, i) => h0 + i * 2).map((h) => <span key={h} style={{ top: (h - h0) * PX }}>{h % 24}h</span>)}</div>
        {dates.map((d) => (
          <div className="colonne" key={d}>
            {h1 > 24 && <i className="minuit" style={{ top: y(1440) }} />}
            {placer(cases.filter((c) => c.date === d)).map(({ bloc: c, voie, voies }, i) => {
              const style = { top: y(c.debut), height: haut(c.debut, c.fin), left: `${voie / voies * 100}%`, width: `${100 / voies}%`, background: c.bg, color: c.fg };
              return c.id
                ? <button type="button" key={c.id} className="bloc" style={style} onClick={() => choisir(c.id!, d)} aria-label={`Modifier ${c.titre}, ${jourLong(d)}, ${heure(c.debut)} à ${heure(c.fin)}`}>{c.titre}</button>
                : <div key={i} className={`bloc fixe${c.petit && !c.court ? " mini" : ""}`} style={style}>{c.court}</div>;
            })}
            {b && creneau && places.includes(d) && (() => {
              const t = b.m.genre === "perso" ? PALETTE[b.m.couleur] : TEINTES[b.m.genre];
              const style = { top: y(creneau[0]), height: haut(...creneau), background: t.bg, color: t.fg };
              if (d !== actif) return <div className="bloc fixe" style={{ ...style, left: 0, width: "100%", opacity: .7 }} />;
              return (
                <div className="choisi" style={style} onPointerDown={saisir("tout")} {...gestes}>
                  <span>{heure(creneau[0])}<br />{creneau[1] - creneau[0] >= 60 && heure(creneau[1])}</span>
                  <i className="poignee haute" onPointerDown={saisir("debut")} {...gestes} />
                  <i className="poignee basse" onPointerDown={saisir("fin")} {...gestes} />
                </div>
              );
            })()}
          </div>
        ))}
      </div>
      {(apres || h1 < 24) && <button type="button" className="etendre" aria-expanded={apres} onClick={() => setApres(!apres)}>{apres ? `Cacher après ${FENETRE[1]}h` : `Voir après ${h1}h`}</button>}
      </Glisser>
      {b && <Panneau key={b.id ?? "nouveau"} b={b} changer={(m, ancre) => setB({ ...b, m: { ...b.m, ...m }, ancre: ancre ?? b.ancre })} fermer={fermer} />}
    </section>
  );
}

function Panneau({ b, changer, fermer }: { b: Brouillon; changer: (m: Partial<Champs>, ancre?: string) => void; fermer: (message?: string) => void }) {
  const { id, m, initial, ancre } = b;
  const [erreur, setErreur] = useState("");
  const [sur, setSur] = useState(false);
  const [plusLoin, setPlusLoin] = useState(m.frequence !== "jamais");
  const [attente, lancer] = useTransition();
  const boite = useRef<HTMLFormElement>(null);
  useEffect(() => { boite.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  });

  const c = duree(m), repete = m.frequence !== "jamais", hebdo = m.frequence === "semaine" || m.frequence === "2semaines";
  const serie = !!id && initial.frequence !== "jamais";
  const teinte = m.genre === "perso" ? PALETTE[m.couleur] : TEINTES[m.genre];
  const vu = enBloc({ ...m, id: "" }, ancre);

  const envoyer = (faire: () => Promise<string | void>, message: string) => lancer(async () => {
    setErreur("");
    try {
      const refus = await faire();
      if (refus) { debug("ecran", "refusé par le serveur", { refus }); setErreur(refus); } else fermer(message);
    } catch (e) {
      debug("ecran", "envoi raté", { erreur: decrire(e) });
      setErreur("Pas enregistré. Vérifie ta connexion et réessaie.");
    }
  });
  const regler = (bord: "debut" | "fin", nom: string) => {
    const val = c[bord === "debut" ? 0 : 1];
    const pas = (n: number) => changer(horaire(etirer(c, bord, val + n)));
    return (
      <div className="regle" role="group" aria-label={nom}>
        <button type="button" aria-label={`${nom} : ${PAS} minutes plus tôt`} onClick={() => pas(-PAS)}>−</button>
        <span>{nom}<strong aria-live="polite">{heure(val)}</strong></span>
        <button type="button" aria-label={`${nom} : ${PAS} minutes plus tard`} onClick={() => pas(PAS)}>+</button>
      </div>
    );
  };

  return (
    <form ref={boite} tabIndex={-1} className="panneau" aria-label={id ? "Modifier le moment" : "Ajouter un moment"}
      onSubmit={(e) => { e.preventDefault(); envoyer(() => sauverMoment(m, id), id ? "Modifié." : "Ajouté."); }}>
      <div className="rang">
        <h3>{jourLong(ancre)}{c[1] > 1440 && <span className="doux"> jusqu’au lendemain</span>}</h3>
        <button type="button" className="lien souligne" onClick={() => fermer()}>Annuler</button>
      </div>
      {serie && <p className="doux">{phraseRepetition(initial)}. Tes changements valent pour toute la série.</p>}
      <div className="deux">{regler("debut", "Début")}{regler("fin", "Fin")}</div>
      <div className="choix" role="group" aria-label="Type de moment" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {GENRES.map(([g, nom]) => (
          <button type="button" key={g} aria-pressed={g === m.genre} onClick={() => changer({ genre: g })} style={g === m.genre ? { background: teinte.bg, color: teinte.fg } : undefined}>{nom}</button>
        ))}
      </div>
      <label className="champ">{m.genre === "bloque" ? "Note pour moi (jamais montrée)" : "Titre"}
        <input value={m.titre} maxLength={80} placeholder={GENRES.find(([g]) => g === m.genre)![2]} onChange={(e) => changer({ titre: e.target.value })} />
      </label>
      {m.genre !== "bloque" && <>
        <label className="champ">Lieu
          <input value={m.lieu} maxLength={80} placeholder="Rennes, chez un pote…" onChange={(e) => changer({ lieu: e.target.value })} />
        </label>
        {m.lieu && <label className="coche"><input type="checkbox" checked={m.lieuVisible} onChange={(e) => changer({ lieuVisible: e.target.checked })} />Les autres voient le lieu</label>}
      </>}
      {m.genre === "perso" && (
        <div className="rang"><span className="champ">Couleur</span>
          <div className="pastilles">{PALETTE.map((p, i) => (
            <button type="button" key={p.nom} className="pastille" aria-label={p.nom} aria-pressed={i === m.couleur} onClick={() => changer({ couleur: i })}>
              <i style={{ background: p.bg, borderColor: "#fff", boxShadow: i === m.couleur ? "0 0 0 3px #17130F" : "none" }} />
            </button>))}
          </div>
        </div>
      )}
      {!plusLoin && <button type="button" className="lien souligne" style={{ alignSelf: "flex-start" }} onClick={() => setPlusLoin(true)}>Répéter</button>}
      {plusLoin && (
        <div>
          <div className="champ" id="repeter">Répéter</div>
          <div className="choix" role="group" aria-labelledby="repeter" style={{ marginTop: 6, gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            {FREQUENCES.map(([f, nom, long]) => <button type="button" key={f} aria-label={long} aria-pressed={f === m.frequence} onClick={() => changer({ frequence: f })}>{nom}</button>)}
          </div>
        </div>
      )}
      {hebdo && (
        <div className="choix" role="group" aria-label="Jours répétés" style={{ gap: 4, gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
          {[0, 1, 2, 3, 4, 5, 6].map((j) => {
            const on = m.jours.includes(j), suite = on ? m.jours.filter((x) => x !== j) : [...m.jours, j].sort();
            return <button type="button" key={j} aria-label={nomJour(j)} aria-pressed={on} onClick={() => suite.length && changer({ jours: suite })}>{nomJour(j)[0].toUpperCase()}</button>;
          })}
        </div>
      )}
      {repete && (
        <div className="deux">
          <label className="champ">À partir du
            <input type="date" required value={m.date} onChange={(e) => dateValide(e.target.value) && changer({ date: e.target.value }, serie ? undefined : e.target.value)} />
          </label>
          <label className="champ">Jusqu’au (facultatif)
            <input type="date" value={m.jusquau ?? ""} min={m.date} onChange={(e) => changer({ jusquau: e.target.value || null })} />
          </label>
        </div>
      )}
      {repete && m.sauts.length > 0 && (
        <div>
          <div className="champ">Dates sautées</div>
          {[...m.sauts].sort().map((d) => (
            <div className="rang" key={d}>{jourLong(d)}
              <button type="button" className="lien souligne" aria-label={`Remettre ${jourLong(d)}`} onClick={() => changer({ sauts: m.sauts.filter((x) => x !== d) })}>Remettre</button>
            </div>
          ))}
        </div>
      )}
      <p className="doux">Les autres verront : <strong>{vu.titre}</strong>, {heure(vu.debut)} à {heure(vu.fin)}{m.genre !== "bloque" && m.lieuVisible && m.lieu && `, ${m.lieu}`}</p>
      {erreur && <p className="erreur" role="alert">{erreur}</p>}
      <div className="valider">
        <button className="bouton" disabled={attente}>{id ? "Enregistrer" : "Ajouter"}</button>
      </div>
      {serie && !initial.sauts.includes(ancre) && <button type="button" className="bouton clair" disabled={attente}
        onClick={() => envoyer(() => sauverMoment({ ...initial, sauts: [...initial.sauts, ancre] }, id), `${jourLong(ancre)} sauté.`)}>Sauter seulement ce jour</button>}
      {id && <button type="button" className="bouton clair" disabled={attente} onClick={() => (sur ? envoyer(() => effacerMoment(id), "Supprimé.") : setSur(true))}>
        {sur ? (serie ? "Oui, supprimer toute la série" : "Oui, supprimer") : "Supprimer"}</button>}
    </form>
  );
}
