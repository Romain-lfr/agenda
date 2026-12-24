// Ce que tu peux changer facilement.
export const PRENOM = "Romain";
export const GROUPE = "3D2";

export type Couleur = { nom: string; bg: string; fg: string };

// Couleurs au choix : lieux où tu dors et moments perso.
export const PALETTE: Couleur[] = [
  { nom: "Bleu", bg: "#1B57C4", fg: "#FFFFFF" },
  { nom: "Bleu ciel", bg: "#9BD8F7", fg: "#17130F" },
  { nom: "Vert", bg: "#0B6E5F", fg: "#FFFFFF" },
  { nom: "Jaune", bg: "#F5C933", fg: "#17130F" },
  { nom: "Noir", bg: "#17130F", fg: "#FFFFFF" },
];

export const TEINTES = {
  cours: { bg: "#D3261B", fg: "#FFFFFF" },
  pause: { bg: "#8E1A12", fg: "#FFFFFF" },
  autonomie: { bg: "#FF9F1C", fg: "#2B1700" },
  bloque: { bg: "#77716B", fg: "#FFFFFF" },
  soiree: { bg: "#6A35C9", fg: "#FFFFFF" },
};

export const LIEUX = ["Chez moi", "Maman", "Papa", "Autre"];
export const COULEURS_LIEUX = [0, 1, 2, 3];

// ADE finit certains titres par le code d'un prof (4 majuscules) : on le retire, sauf si c'est un de ces sigles.
export const SIGLES = ["RECO"];

// Noms courts pour la vue semaine : si le titre contient le mot de gauche, on affiche celui de droite.
export const NOMS_COURTS: [string, string][] = [
  ["Administration BD", "Admin BD"],
  ["Techniques IA", "IA"],
  ["Données massives", "Big data"],
  ["Optimisation", "Optim"],
  ["Statistique", "Stats"],
  ["Droit", "Droit"],
  ["Anglais", "Anglais"],
  ["Entrepreneuriat", "Entrep."],
  ["Com info", "Com"],
  ["PPP", "PPP"],
];
