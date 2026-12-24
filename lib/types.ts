export type Genre = "bloque" | "soiree" | "perso";
export type Frequence = "jamais" | "semaine" | "2semaines" | "mois";

export type Moment = {
  id: string;
  genre: Genre;
  titre: string;
  lieu: string;
  lieuVisible: boolean;
  date: string;
  debut: string;
  fin: string;
  frequence: Frequence;
  jours: number[];
  jusquau: string | null;
  sauts: string[];
  couleur: number;
};

export type Nuit = { lieu: number; texte: string };

/** Un bloc prêt à afficher. Il part chez les visiteurs : rien de privé dedans. */
export type Bloc = {
  date: string;
  debut: number;
  fin: number;
  titre: string;
  court: string;
  detail: string;
  bg: string;
  fg: string;
  petit: boolean;
};
