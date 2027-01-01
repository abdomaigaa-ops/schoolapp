import { getBrand } from "@/lib/brand";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { EmploiDuTempsView } from "@/components/emploi-du-temps/emploi-du-temps-view";
import { peut } from "@/features/doctorant/domain/capacites";
import { getMoi } from "@/features/doctorant/server/moi";
import { getSemainesAffichees } from "@/lib/semaines";
import { getFuseauActif } from "@/lib/fuseau";
import { dateDepuisIso, dateHeureDansFuseau, getCalendrierActif } from "@/lib/calendrier";
import { lundiDeSemaine, semaineParDefaut } from "@/lib/teacher-schedule";
import { isoWeekKey } from "@/lib/horaires-grid";
import type { GrilleResponse, SeanceResponse } from "@/lib/horaires-grid";
import { chargerSemaineDoctorant } from "@/lib/emploi-du-temps-semaine-server";
import { DoctorantAppShell } from "../doctorant-shell";

export const metadata = { title: "Espace doctorant · Emploi du temps" };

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

  // Préchargement de la semaine ouverte : affichage immédiat au clic.
  let initialWeek: number | undefined;
  let initialGrille: GrilleResponse | null = null;
  let initialSeances: SeanceResponse[] | null = null;
  if (aujourdhui) {
    const today = dateDepuisIso(aujourdhui);
    const week = semaineParDefaut(semaines, today, getCalendrierActif());
    const monday = lundiDeSemaine(week, semaines, getCalendrierActif());
    if (monday) {
      const data = await chargerSemaineDoctorant(student, isoWeekKey(monday));
      if (data?.grille) {
        initialWeek = week;
        initialGrille = data.grille;
        initialSeances = data.semaine.seances;
      }
    }
  }

  return (
    <DoctorantAppShell student={student}>
      <EmploiDuTempsView
        semaines={semaines}
        aujourdhui={aujourdhui}
        initialWeek={initialWeek}
        initialGrille={initialGrille}
        initialSeances={initialSeances}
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
