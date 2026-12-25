"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition, type ReactNode, type TouchEvent } from "react";
import { debug } from "@/lib/debug";

const SEUIL = 50; // en pixels : en dessous, la semaine revient à sa place
const BORD = 20; // le bord de l'écran sert déjà au « retour » du téléphone

type Props = { semaine: string; avant: string; apres: string; bloque?: boolean; children: ReactNode };

/** Glisser au doigt vers la gauche ou la droite pour changer de semaine. */
export function Glisser({ semaine, avant, apres, bloque = false, children }: Props) {
  const router = useRouter();
  const [attente, lancer] = useTransition();
  const boite = useRef<HTMLDivElement>(null);
  const doigt = useRef<{ x: number; y: number; dx: number; pris: boolean } | null>(null);
  const parti = useRef<{ sens: 1 | -1; semaine: string } | null>(null);

  const poser = (x: string, opacite = "", anime = true) => {
    const s = boite.current!.style;
    s.transition = anime ? "" : "none"; s.translate = x; s.opacity = opacite;
  };

  // Navigation finie : la nouvelle semaine entre par l'autre côté. Si elle a échoué, l'ancienne revient.
  useEffect(() => {
    const p = parti.current;
    if (attente || !p) return;
    parti.current = null;
    if (p.semaine !== semaine) { poser(`${p.sens * 30}%`, "0", false); void boite.current!.offsetWidth; }
    poser("");
  }, [attente, semaine]);

  const debut = (e: TouchEvent) => {
    const t = e.touches[0];
    const libre = !bloque && !attente && e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.01;
    if (doigt.current?.pris) poser("");
    doigt.current = libre && t.clientX > BORD && t.clientX < window.innerWidth - BORD ? { x: t.clientX, y: t.clientY, dx: 0, pris: false } : null;
  };
  const bouge = (e: TouchEvent) => {
    const d = doigt.current, t = e.touches[0];
    if (!d) return;
    d.dx = t.clientX - d.x;
    if (!d.pris) {
      const dy = Math.abs(t.clientY - d.y);
      if (Math.max(Math.abs(d.dx), dy) < 10) return;
      if (Math.abs(d.dx) < dy * 1.5) { doigt.current = null; return; } // il fait défiler la page
      d.pris = true;
    }
    poser(`${d.dx}px`, "", false);
  };
  const fin = () => {
    const d = doigt.current;
    doigt.current = null;
    if (!d?.pris) return;
    if (Math.abs(d.dx) < SEUIL) return poser("");
    const sens = d.dx < 0 ? 1 : -1;
    debug("ecran", "semaine changée en glissant", { sens });
    parti.current = { sens, semaine };
    poser(`${sens * -30}%`, "0.3");
    lancer(() => router.push(sens > 0 ? apres : avant, { scroll: false }));
  };
  const annule = () => { if (doigt.current?.pris) poser(""); doigt.current = null; };

  return (
    <div className="glisser" onTouchStart={debut} onTouchMove={bouge} onTouchEnd={fin} onTouchCancel={annule}>
      <div ref={boite}>{children}</div>
    </div>
  );
}
