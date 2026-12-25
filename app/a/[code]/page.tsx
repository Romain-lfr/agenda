import Link from "next/link";
import { notFound } from "next/navigation";
import { Glisser } from "@/components/glisser";
import { Fleche, Lune } from "@/components/icones";
import { bonCode } from "@/lib/acces";
import { nuitPublique, semaine, type NuitPublique } from "@/lib/agenda";
import { PRENOM, TEINTES } from "@/lib/config";
import { aujourdhui, dateValide, heure, intervalle, jourCourt, jourLong, jourSemaine, lundi, plus, vendredi } from "@/lib/dates";
import { debug } from "@/lib/debug";
import { placer, resume } from "@/lib/grille";
import type { Bloc } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
type Jour = { date: string; blocs: Bloc[] };

export default async function Page({ params, searchParams }: Props) {
  const { code } = await params;
  if (!bonCode(code)) notFound();
  const s = await searchParams;
  const base = `/a/${code}`;
  const jour = dateValide(s.jour) ? s.jour : null;
  const lun = lundi(jour ?? (dateValide(s.semaine) ? s.semaine : aujourdhui()));
  const [jours, nuit] = await Promise.all([semaine(lun), nuitPublique(vendredi(lun))]);
  debug("page", jour ? "vue jour" : "vue semaine", { jour, lundi: lun, blocs: jours.reduce((n, j) => n + j.blocs.length, 0), nuit: nuit !== null });
  return jour ? <VueJour {...{ base, jour, jours, nuit }} /> : <VueSemaine {...{ base, lun, jours, nuit }} />;
}

const PX = 32; // hauteur d'une heure

function VueSemaine({ base, lun, jours, nuit }: { base: string; lun: string; jours: Jour[]; nuit: NuitPublique | null }) {
  const ce = lundi(aujourdhui()) === lun;
  const tot = Math.min(480, ...jours.flatMap((j) => j.blocs.map((b) => b.debut)));
  const h0 = Math.floor(tot / 60);
  const pas = Array.from({ length: Math.ceil((24 - h0) / 2) }, (_, i) => h0 + i * 2);
  const y = (min: number) => ((min - h0 * 60) / 60) * PX;
  return (
    <main className="page">
      <div className="rang">
        <div>
          <h1>{PRENOM}</h1>
          <p className="doux">Semaine {intervalle(lun, plus(lun, 6))}</p>
        </div>
        <nav aria-label="Changer de semaine" style={{ display: "flex", gap: 8 }}>
          <Link className="carre" aria-label="Semaine précédente" href={`${base}?semaine=${plus(lun, -7)}`} prefetch={false}><Fleche sens="gauche" /></Link>
          <Link className="carre" aria-label="Semaine suivante" href={`${base}?semaine=${plus(lun, 7)}`} prefetch={false}><Fleche sens="droite" /></Link>
        </nav>
      </div>
      {!ce && <Link className="lien souligne" href={base} prefetch={false}>Revenir à cette semaine</Link>}
      <div className="nuit" style={nuit ? { background: nuit.bg, color: nuit.fg } : { background: "var(--fond)" }}>
        <Lune />
        <div>{ce ? "Ce week-end" : "Ce week-end-là"}, il dort <strong>{nuit?.titre ?? "Pas encore décidé"}</strong></div>
      </div>
      <Glisser semaine={lun} avant={`${base}?semaine=${plus(lun, -7)}`} apres={`${base}?semaine=${plus(lun, 7)}`}>
      <div className="sept">
        <span />
        {jours.map((j) => (
          <Link key={j.date} href={`${base}?jour=${j.date}`} prefetch={false} aria-label={jourLong(j.date)} aria-current={j.date === aujourdhui() ? "date" : undefined}>
            {jourCourt(j.date)}<strong>{Number(j.date.slice(8))}</strong>
          </Link>
        ))}
      </div>
      <div className="sept" style={{ height: (24 - h0) * PX }}>
        <div className="heures">{pas.map((h) => <span key={h} style={{ top: (h - h0) * PX }}>{h}h</span>)}</div>
        {jours.map((j) => (
          <div className="colonne" key={j.date}>
            {placer(j.blocs).map(({ bloc: b, voie, voies }, i) => (
              <div key={i} className={`bloc${b.petit && !b.court ? " mini" : ""}`} title={`${heure(b.debut)} ${b.titre}`}
                style={{ top: y(b.debut), height: (Math.min(b.fin, 1440) - b.debut) / 60 * PX - 1, left: `${voie / voies * 100}%`, width: `${100 / voies}%`, background: b.bg, color: b.fg }}>
                {b.court}{(b.fin > 1440 || b.bg === TEINTES.soiree.bg) && <small>{b.detail}</small>}
              </div>
            ))}
          </div>
        ))}
      </div>
      {nuit && (
        <div className="sept" style={{ paddingTop: 5 }}>
          <div className="dodo" style={{ gridColumn: "6 / span 2", background: nuit.bg, color: nuit.fg }}>{nuit.court}</div>
        </div>
      )}
      </Glisser>
      <div className="legende">
        {([["Cours", "cours"], ["Midi, pause", "pause"], ["Autonomie", "autonomie"], ["Occupé", "bloque"], ["Soirée", "soiree"]] as const).map(([nom, t]) => (
          <span key={t}><i style={{ background: TEINTES[t].bg }} />{nom}</span>
        ))}
      </div>
    </main>
  );
}

function VueJour({ base, jour, jours, nuit }: { base: string; jour: string; jours: Jour[]; nuit: NuitPublique | null }) {
  const blocs = jours[jourSemaine(jour)].blocs;
  const lun = lundi(jour);
  return (
    <main className="page etroit">
      <Link className="lien" href={`${base}?semaine=${lun}`} prefetch={false}><Fleche sens="gauche" />La semaine</Link>
      <h1>{jourLong(jour)}</h1>
      <p style={{ marginTop: 6, color: "var(--doux)" }}>{resume(blocs)}</p>
      <nav className="jours" aria-label="Changer de jour">
        {jours.map((j) => (
          <Link key={j.date} href={`${base}?jour=${j.date}`} prefetch={false} aria-label={jourLong(j.date)} aria-current={j.date === jour ? "page" : undefined}>
            {jourCourt(j.date)}<strong>{Number(j.date.slice(8))}</strong>
          </Link>
        ))}
      </nav>
      {blocs.length ? (
        <ol className="liste">
          {blocs.map((b, i) => (
            <li key={i} className={b.petit ? "fin" : undefined}>
              <time>{heure(b.debut)}</time>
              <div className="carte" style={{ background: b.bg, color: b.fg }}><strong>{b.titre}</strong>{b.detail}</div>
            </li>
          ))}
        </ol>
      ) : <p className="vide">Rien de prévu, il est libre</p>}
      {nuit && [4, 5].includes(jourSemaine(jour)) && (
        <div className="nuit" style={{ background: nuit.bg, color: nuit.fg, fontSize: 17 }}><Lune taille={22} /><span>Cette nuit, il dort : <b>{nuit.phrase}</b></span></div>
      )}
    </main>
  );
}
