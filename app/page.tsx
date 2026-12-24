import { PRENOM } from "@/lib/config";

export default function Accueil() {
  return (
    <main className="page etroit" style={{ justifyContent: "center", gap: 10 }}>
      <h1>Agenda de {PRENOM}</h1>
      <p>Cet agenda est privé. Demande le lien à {PRENOM} pour l’ouvrir.</p>
    </main>
  );
}
