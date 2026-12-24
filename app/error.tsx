"use client";
export default function Erreur({ reset }: { reset: () => void }) {
  return (
    <main className="page etroit" style={{ justifyContent: "center", gap: 14 }}>
      <h1>L’agenda ne répond pas</h1>
      <p>Réessaie dans quelques secondes.</p>
      <button className="bouton" onClick={reset}>Réessayer</button>
    </main>
  );
}
