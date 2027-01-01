import { getBrand } from "@/lib/brand";
import { requireStudent } from "@/lib/session";
import { getSemainesAffichees } from "@/lib/semaines";
import { inscriptionsEtudiant } from "@/lib/matieres";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { getFuseauActif } from "@/lib/fuseau";
import { dateDepuisIso, dateHeureDansFuseau, getCalendrierActif } from "@/lib/calendrier";
import { lundiDeSemaine, semaineParDefaut } from "@/lib/teacher-schedule";
import { isoWeekKey } from "@/lib/horaires-grid";
import type { GrilleResponse, SeanceResponse } from "@/lib/horaires-grid";
import { chargerSemaineEtudiant } from "@/lib/emploi-du-temps-semaine-server";

export const metadata = { title: "Espace étudiant · Emploi du temps" };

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

  // Préchargement de la semaine ouverte : affichage immédiat au clic.
  let initialWeek: number | undefined;
  let initialGrille: GrilleResponse | null = null;
  let initialSeances: SeanceResponse[] | null = null;
  if (aujourdhui) {
    const today = dateDepuisIso(aujourdhui);
    const week = semaineParDefaut(semaines, today, getCalendrierActif());
    const monday = lundiDeSemaine(week, semaines, getCalendrierActif());
    if (monday) {
      const data = await chargerSemaineEtudiant(student, isoWeekKey(monday));
      if (data?.grille) {
        initialWeek = week;
        initialGrille = data.grille;
        initialSeances = data.semaine.seances;
      }
    }
  }

  return (
    <EmploiDuTempsView
      semaines={semaines}
      aujourdhui={aujourdhui}
      initialWeek={initialWeek}
      initialGrille={initialGrille}
      initialSeances={initialSeances}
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
