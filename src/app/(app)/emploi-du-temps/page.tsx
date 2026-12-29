import { getBrand } from "@/lib/brand";
import { requireStudent } from "@/lib/session";
import { getSemainesAffichees, SEMESTRE_COURANT } from "@/lib/semaines";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  await requireStudent();

  const brand = await getBrand();
  const semaines = await getSemainesAffichees(SEMESTRE_COURANT);

  return (
    <EmploiDuTempsView
      semaines={semaines}
      variant="etudiant"
      apiBase="/api/v1/etudiant/emploi-du-temps"
      baseHref="/emploi-du-temps"
      backHref="/tableau-de-bord"
      backParent="Tableau de bord"
      loginHref="/connexion"
      footerText={brand.espaces.etudiant}
    />
  );
}
