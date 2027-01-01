import { getBrand } from "@/lib/brand";
import { requireStudent } from "@/lib/session";
import { getSemainesAffichees } from "@/lib/semaines";
import { inscriptionsEtudiant } from "@/lib/matieres";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { getFuseauActif } from "@/lib/fuseau";
import { dateHeureDansFuseau } from "@/lib/calendrier";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const student = await requireStudent();

  const brand = await getBrand();
  const inscriptions = await inscriptionsEtudiant(student.id);
  const semestres = [
    ...new Set(inscriptions.flatMap((i) => i.semestres.map((s) => s.code))),
  ];
  const semaines = await getSemainesAffichees(semestres);
  const fuseau = getFuseauActif();
  const aujourdhui = fuseau ? dateHeureDansFuseau(new Date(), fuseau)?.date : undefined;

  return (
    <EmploiDuTempsView
      semaines={semaines}
      aujourdhui={aujourdhui}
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
