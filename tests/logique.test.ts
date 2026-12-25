import { describe, expect, it } from "vitest";
import { blocsCours, lireIcs, pourMonGroupe, titrePropre } from "@/lib/ade";
import { deplacer, etirer, fenetre, poser, tracer } from "@/lib/creneau";
import { enHorloge, intervalle, jourSemaine, lundi, vendredi } from "@/lib/dates";
import { placer, resume } from "@/lib/grille";
import { enBloc, occurrences, phraseRepetition } from "@/lib/moments";
import type { Moment } from "@/lib/types";

const ev = (a: string, b: string, resume: string, salle = "B05 - 107") =>
  ["BEGIN:VEVENT", `DTSTART:${a}`, `DTEND:${b}`, `SUMMARY:${resume}`, `LOCATION:${salle}`, "DESCRIPTION:\\nPROF Secret\\n", "END:VEVENT"].join("\r\n");
const ics = (...e: string[]) => ["BEGIN:VCALENDAR", ...e, "END:VCALENDAR"].join("\r\n");

const moment = (x: Partial<Moment>): Moment => ({
  id: "1", genre: "soiree", titre: "", lieu: "Rennes", lieuVisible: true, date: "2027-01-09", debut: "21:00", fin: "03:00",
  frequence: "jamais", jours: [5], jusquau: null, sauts: [], couleur: 0, ...x,
});

describe("ADE", () => {
  it.each([
    ["R5.01 management CM 3I", true, "management"],
    ["R5.03 Politique de com. CM 3 I", true, "Politique de com."],
    ["R5.01 management CM 2I", false, "management"],
    ["R5.C.08 Techniques IA Graphes TD Noté 3D I", true, "Techniques IA Graphes noté"],
    ["R5.C.08 Techniques IA Graphes TD Noté 3C I", false, "Techniques IA Graphes noté"],
    ["R5.A.06 (R5.C.04) Prog. multimédia CM 3 I", true, "Prog. multimédia"],
    ["SAé5.C.01 DS RECO 3B2CD I", true, "DS RECO"],
    ["SAé5.C.01 DS BD 3AB I", false, "DS BD"],
    ["R6.C.05 Administration BD TD 3D2  I", true, "Administration BD"],
    ["SAé5.C.01 BD CTHI TD 3D I", true, "BD"],
    ["SAé5.C.01 Sys Rec MBRA FGUI TP 3D2 I", true, "Sys Rec"],
    ["Forum armée de terre + DGA + DGSE", true, "Forum armée de terre + DGA + DGSE"],
    ["Accueil INFO 3A", true, "Accueil INFO 3A"],
  ])("lit « %s »", (resume, pourMoi, titre) => {
    expect(pourMonGroupe(resume, "3D2")).toBe(pourMoi);
    expect(titrePropre(resume)).toBe(titre);
  });

  it("lit le lundi 4 janvier avec midi et pauses, à l'heure de Paris", () => {
    const b = blocsCours(lireIcs(ics(
      ev("20270104T071500Z", "20270104T091500Z", "R5.C.02 PPP Autonomie TD 3D I"),
      ev("20270104T071500Z", "20270104T091500Z", "R5.C.02 PPP Autonomie TD 3C I"),
      ev("20270104T093000Z", "20270104T113000Z", "R6.C.05 Administration BD CM 3B2CD I", "B03 - Amphi 1 (007)"),
      ev("20270104T123000Z", "20270104T143000Z", "R6.C.05 Administration BD TD 3D I"),
      ev("20270104T144500Z", "20270104T164500Z", "R6.C.05 Administration BD TD 3D I"),
    )));
    expect(b.map((x) => [x.debut, x.fin, x.titre])).toEqual([
      [495, 615, "PPP en autonomie"], [615, 630, "Pause"], [630, 750, "Administration BD"],
      [750, 810, "Midi"], [810, 930, "Administration BD"], [930, 945, "Pause"], [945, 1065, "Administration BD"],
    ]);
    expect(b[2].detail).toBe("Jusqu’à 12h30, Amphi 1");
    expect(JSON.stringify(b)).not.toContain("Secret");
  });
  it("passe à l'heure d'été", () => {
    expect(lireIcs(ics(ev("20270405T061500Z", "20270405T081500Z", "R6.01 Entrepreneuriat TD 3D I")))[0].debut).toBe(495);
  });
  it("met midi même quand le matin finit tôt, et rien si l'après-midi est libre", () => {
    const mardi = blocsCours(lireIcs(ics(ev("20270105T071500Z", "20270105T091500Z", "A CM 3D I"), ev("20270105T123000Z", "20270105T143000Z", "B CM 3D I"))));
    expect(mardi.filter((x) => x.petit).map((x) => [x.titre, x.debut])).toEqual([["Midi", 750]]);
    const jeudi = blocsCours(lireIcs(ics(ev("20270107T071500Z", "20270107T091500Z", "A TP 3D2 I"), ev("20270107T093000Z", "20270107T113000Z", "B TP 3D2 I"))));
    expect(jeudi.filter((x) => x.petit).map((x) => x.titre)).toEqual(["Pause"]);
  });
  it("ne garde que le groupe 3D2", () => {
    const oui = ["X TD 3D I", "X TP 3D2 I", "X CM 3B2CD I", "Réunion de rentrée"], non = ["X TD 3C I", "X TP 3D1 I", "X TP 3C2 I", "X CM 2D I"];
    expect(oui.filter((r) => !pourMonGroupe(r))).toEqual([]);
    expect(non.filter((r) => pourMonGroupe(r))).toEqual([]);
  });
  it("nettoie les titres", () => {
    expect(titrePropre("R5.C.08 Techniques IA DS 3B2CD I")).toBe("DS Techniques IA");
    expect(titrePropre("R6.02 Droit du numérique TD 3D I")).toBe("Droit du numérique");
  });
  it("recolle les lignes coupées", () => {
    const c = lireIcs(ics(ev("20270104T071500Z", "20270104T091500Z", "Droit du\r\n  numérique TD 3D I")));
    expect(c[0].titre).toBe("Droit du numérique");
  });
});

describe("moments", () => {
  it("cache la note d'un moment bloqué et un lieu masqué", () => {
    const b = enBloc(moment({ genre: "bloque", titre: "Médecin", lieu: "Lannion" }), "2027-01-09");
    expect(JSON.stringify(b)).not.toMatch(/Médecin|Lannion/);
    expect(JSON.stringify(enBloc(moment({ lieuVisible: false }), "2027-01-09"))).not.toContain("Rennes");
  });
  it("gère une soirée après minuit", () => {
    const b = enBloc(moment({}), "2027-01-09");
    expect([b.debut, b.fin, b.detail]).toEqual([1260, 1620, "Jusqu’à 3h, Rennes"]);
  });
  it("répète", () => {
    const j = (m: Partial<Moment>, a: string, b: string) => occurrences(moment(m), a, b).map((d) => d.slice(5));
    expect(j({ frequence: "semaine", jours: [1, 3], date: "2027-01-05" }, "2027-01-04", "2027-01-15")).toEqual(["01-05", "01-07", "01-12", "01-14"]);
    expect(j({ frequence: "2semaines" }, "2027-01-04", "2027-02-10")).toEqual(["01-09", "01-23", "02-06"]);
    expect(j({ frequence: "mois", date: "2027-01-31" }, "2027-01-01", "2027-05-31")).toEqual(["01-31", "03-31", "05-31"]);
    expect(j({ frequence: "semaine", sauts: ["2027-01-16"], jusquau: "2027-01-23" }, "2027-01-01", "2027-03-01")).toEqual(["01-09", "01-23"]);
    expect(j({}, "2027-01-10", "2027-01-20")).toEqual([]);
  });
  it("décrit la répétition", () => {
    expect(phraseRepetition(moment({ frequence: "2semaines", jours: [3, 1], jusquau: "2027-06-30" })))
      .toBe("Chaque mardi et jeudi, une semaine sur deux, jusqu’au 30/06/2027");
  });
});

describe("dates et grille", () => {
  it("calcule les semaines", () => {
    expect([jourSemaine("2027-01-04"), lundi("2027-01-10"), vendredi("2027-01-10")]).toEqual([0, "2027-01-04", "2027-01-08"]);
    expect(intervalle("2026-12-28", "2027-01-03")).toBe("du 28 décembre au 3 janvier");
  });
  it("met côte à côte les blocs qui se chevauchent", () => {
    const x = (debut: number, fin: number) => ({ ...enBloc(moment({}), "2027-01-09"), debut, fin });
    expect(placer([x(480, 600), x(540, 660), x(600, 700), x(800, 900)]).map((p) => [p.voie, p.voies])).toEqual([[0, 2], [1, 2], [0, 2], [0, 1]]);
    expect(resume([x(1260, 1620)])).toBe("Libre jusqu’à 21h");
  });
});

describe("créneau posé dans la semaine", () => {
  it("se cale sur la demi-heure : 1 h en journée, 3 h le soir", () => {
    expect(poser(617)).toEqual([600, 660]);
    expect(poser(1270)).toEqual([1260, 1440]);
    expect(poser(1640)[0]).toBe(1410); // touché après minuit : reste sur le jour de départ
  });
  it("s'étire sans jamais se retourner ni durer 24 h", () => {
    expect(etirer([600, 660], "fin", 722)).toEqual([600, 720]);
    expect(etirer([600, 660], "fin", 500)).toEqual([600, 615]);
    expect(etirer([600, 660], "debut", 900)).toEqual([645, 660]);
    expect(etirer([600, 660], "fin", 9999)).toEqual([600, 600 + 1425]);
    expect(etirer([1260, 1620], "debut", 0)).toEqual([195, 1620]);
  });
  it("se déplace en gardant sa durée, même après minuit", () => {
    expect(deplacer([1260, 1620], 1322)).toEqual([1320, 1680]);
    expect(deplacer([600, 660], -50)).toEqual([0, 60]);
  });
  it("se trace dans les deux sens", () => {
    expect(tracer(605, 700)).toEqual([600, 705]);
    expect(tracer(700, 605)).toEqual([600, 705]);
  });
  it("redonne une heure d'horloge", () => {
    expect([495, 1440, 1620].map(enHorloge)).toEqual(["08:15", "00:00", "03:00"]);
  });
  it("affiche 7h-22h, élargi seulement si besoin", () => {
    const f = (blocs: [number, number][], choisi: [number, number] | null = null) => fenetre(blocs.map(([debut, fin]) => ({ debut, fin })), choisi, 28);
    expect(f([[495, 615]])).toEqual([7, 22]);
    expect(f([[1260, 1620]])).toEqual([7, 22]); // commence avant 22h : coupé en bas
    expect(f([[330, 400], [1380, 1530]])).toEqual([5, 26]);
    expect(f([], [1260, 1620])).toEqual([7, 27]);
    expect(f([], [1410, 2000])).toEqual([7, 28]);
  });
});
