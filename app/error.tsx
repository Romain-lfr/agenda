"use client";
import { useEffect } from "react";
import { debug, decrire } from "@/lib/debug";

export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => debug("erreur", "page en erreur", { erreur: decrire(error), digest: error.digest }), [error]);
  return (
    <main className="page etroit" style={{ justifyContent: "center", gap: 14 }}>
      <h1>L’agenda ne répond pas</h1>
      <p>Réessaie dans quelques secondes.</p>
      <button className="bouton" onClick={reset}>Réessayer</button>
    </main>
  );
}
