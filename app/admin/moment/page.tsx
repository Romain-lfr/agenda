import { Formulaire } from "@/components/formulaire";
import { exigerAdmin } from "@/lib/acces";
import { aujourdhui, jourSemaine } from "@/lib/dates";
import { debug } from "@/lib/debug";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ajouter un moment" };

export default async function Nouveau() {
  await exigerAdmin();
  const date = aujourdhui();
  debug("page", "nouveau moment", { date });
  return <Formulaire initial={{
    genre: "soiree", titre: "", lieu: "", lieuVisible: true, date, debut: "21:00", fin: "03:00",
    frequence: "jamais", jours: [jourSemaine(date)], jusquau: null, sauts: [], couleur: 0,
  }} />;
}
