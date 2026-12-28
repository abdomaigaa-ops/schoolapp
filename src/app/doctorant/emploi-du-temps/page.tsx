import { getBrand } from "@/lib/brand";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../doctorant-shell";
import { BoutonRetour } from "@/components/bouton-retour";

export const dynamic = "force-dynamic";

export default async function DoctorantSchedulePage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  // Pas d'affectation active : pas d'emploi du temps.
  if (!peut(moi.capacites, "seances.voir")) redirect("/doctorant");
  const brand = await getBrand();

  return (
    <DoctorantAppShell student={student}>
      <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>
      <EmploiDuTempsView
        variant="enseignant"
        apiBase="/api/v1/doctorant/emploi-du-temps"
        baseHref="/doctorant/emploi-du-temps"
        footerText={brand.espaces.doctorant}
        loginHref="/connexion"
      />
    </DoctorantAppShell>
  );
}
