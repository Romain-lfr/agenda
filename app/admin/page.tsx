import Link from "next/link";
import { Connexion, CopierLien, Dors } from "@/components/admin";
import { Planning } from "@/components/planning";
import { estAdmin } from "@/lib/acces";
import { ade, couleursLieux } from "@/lib/agenda";
import { blocsCours, lireIcs } from "@/lib/ade";
import { GROUPE, PALETTE, TEINTES } from "@/lib/config";
import { aParis, aujourdhui, dateValide, heure, intervalle, jourLong, lundi, plus, vendredi } from "@/lib/dates";
import { debug } from "@/lib/debug";
import { nuitDu, tousLesMoments } from "@/lib/db";
import { duree, occurrences, phraseRepetition } from "@/lib/moments";
import { actualiserAde, deconnexion } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mon agenda" };

export default async function Admin({ searchParams }: { searchParams: Promise<{ w?: string; m?: string }> }) {
  if (!(await estAdmin())) return <Connexion />;
  const { w, m: ouvrir } = await searchParams;
  const jour = aujourdhui();
  const ven = vendredi(dateValide(w) ? w : jour);
  const [nuit, couleurs, moments, etat] = await Promise.all([nuitDu(ven), couleursLieux(), tousLesMoments(), ade()]);

  const tous = lireIcs(etat.ics), cours = tous.filter((c) => c.date >= jour);
  const semaine = lundi(ven), dimanche = plus(semaine, 6);
  const lun = cours[0] && lundi(cours[0].date);
  const n = cours.filter((c) => c.date <= plus(lun ?? jour, 6)).length;

  const aVenir = moments
    .map((m) => ({ m, prochain: occurrences(m, plus(jour, -1), plus(jour, 800))[0] }))
    .sort((a, b) => (a.prochain ?? "9").localeCompare(b.prochain ?? "9"));
  debug("page", "admin", { vendredi: ven, coursAVenir: cours.length, moments: moments.length, etatAde: etat.erreur ?? "ok" });
  const code = process.env.VIEW_CODE ?? "";

  return (
    <main className="page etroit">
      <div className="rang">
        <h1 style={{ fontSize: 32 }}>Mon agenda</h1>
        {code.length >= 10 && <Link className="lien souligne" href={`/a/${code}`} prefetch={false}>Vue des autres</Link>}
      </div>
      <Dors key={ven} vendredi={ven} nuit={nuit} couleurs={couleurs}
        titre={ven === vendredi(jour) ? "Je dors où ce week-end ?" : "Je dors où ce week-end-là ?"}
        dates={`Nuits ${intervalle(ven, plus(ven, 1)).replace(" au ", " et du ")}`}
        avant={`/admin?w=${plus(ven, -7)}`} apres={`/admin?w=${plus(ven, 7)}`} />

      <Planning lun={semaine} jour={jour} moments={moments} ouvrir={moments.find((m) => m.id === ouvrir)?.id}
        cours={blocsCours(tous.filter((c) => c.date >= semaine && c.date <= dimanche))} />

      <section className="section">
        <div className="rang">
          <div>
            <h2>Cours ADE, groupe {GROUPE}</h2>
            <p className="doux">{lun ? `${n} créneau${n > 1 ? "x" : ""} ${lun === lundi(jour) ? "restants cette semaine" : `la semaine ${intervalle(lun, plus(lun, 6))}`}` : "Aucun cours à venir"}</p>
          </div>
          <form action={actualiserAde}><button className="bouton petit rouge">Actualiser</button></form>
        </div>
        {etat.le && <p className="doux">Dernier import : {jourLong(aParis(new Date(etat.le)).date).toLowerCase()} à {heure(aParis(new Date(etat.le)).min)}</p>}
        {etat.erreur && <p className="erreur" role="status">{etat.erreur}</p>}
      </section>

      <section className="section">
        <h2>Ce que j’ai ajouté</h2>
        {!aVenir.length && <p className="doux" style={{ marginTop: 6 }}>Rien pour l’instant. Touche un créneau dans ta semaine pour commencer.</p>}
        {aVenir.map(({ m, prochain }) => {
          const [a, b] = duree(m);
          const nom = m.genre === "bloque" ? m.titre || "Moment bloqué" : m.titre || (m.genre === "soiree" ? "Soirée" : "Perso");
          return (
            <Link key={m.id} className="item" href={`/admin?w=${prochain ?? m.date}&m=${m.id}`} prefetch={false} scroll={false}>
              <i style={{ background: m.genre === "perso" ? PALETTE[m.couleur].bg : TEINTES[m.genre].bg }} />
              <span>
                <strong>{nom}{m.lieu && `, ${m.lieu}`}</strong><br />
                <span className="doux">{prochain ? jourLong(prochain) : "Passé"}, {heure(a)} à {heure(b)}{m.frequence !== "jamais" && <><br />{phraseRepetition(m)}</>}</span>
              </span>
              <span className="doux" style={{ flex: "none" }}>Modifier</span>
            </Link>
          );
        })}
      </section>

      <div style={{ marginTop: "auto", paddingTop: 24 }}>
        <div className="rang">
          {code.length >= 10 ? <CopierLien chemin={`/a/${code}`} /> : <p className="erreur">VIEW_CODE manque ou fait moins de 10 caractères : le lien partagé ne marche pas.</p>}
          <form action={deconnexion}><button className="lien souligne">Se déconnecter</button></form>
        </div>
      </div>
    </main>
  );
}
