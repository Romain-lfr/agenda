import { notFound } from "next/navigation";
import { Formulaire } from "@/components/formulaire";
import { exigerAdmin } from "@/lib/acces";
import { aujourdhui } from "@/lib/dates";
import { debug } from "@/lib/debug";
import { unMoment } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Modifier un moment" };

export default async function Modifier({ params }: { params: Promise<{ id: string }> }) {
  await exigerAdmin();
  const m = await unMoment((await params).id);
  debug("page", "modifier un moment", { trouve: m !== null });
  if (!m) notFound();
  const { id, ...initial } = m;
  return <Formulaire id={id} initial={initial} aujourdhui={aujourdhui()} />;
}
