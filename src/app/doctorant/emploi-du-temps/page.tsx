import { getBrand } from "@/lib/brand";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi } from "@/features/doctorant/server/moi";
import { getSemainesAffichees } from "@/lib/semaines";
import { getFuseauActif } from "@/lib/fuseau";
import { dateHeureDansFuseau } from "@/lib/calendrier";
import { DoctorantAppShell } from "../doctorant-shell";

export const dynamic = "force-dynamic";

export default async function DoctorantSchedulePage() {
  const student = await requireStudent();
  const moi = await getMoi(student);
  if (!peut(moi.capacites, "seances.voir")) redirect("/doctorant");
  const brand = await getBrand();
  // Semaines centrales affichées (aucun semestre codé en dur).
  const semaines = await getSemainesAffichees();
  const fuseau = getFuseauActif();
  const aujourdhui = fuseau ? dateHeureDansFuseau(new Date(), fuseau)?.date : undefined;

  return (
    <DoctorantAppShell student={student}>
      <EmploiDuTempsView
        semaines={semaines}
        aujourdhui={aujourdhui}
        variant="enseignant"
        apiBase="/api/v1/doctorant/emploi-du-temps"
        baseHref="/doctorant/emploi-du-temps"
        footerText={brand.espaces.doctorant}
        loginHref="/connexion"
        backHref="/doctorant"
        backParent="Tableau de bord"
      />
    </DoctorantAppShell>
  );
}
