import { notFound } from "next/navigation";
import { requireStudent } from "@/lib/session";
import { etudiantCourant } from "@/features/choix-filiere/server/session";
import { campagneActive, dernierClassement } from "@/features/choix-filiere/server/repository";
import { construireEtat, peutVoirChoixFiliere } from "@/features/choix-filiere/domain/rules";
import { EnTete } from "@/features/choix-filiere/components/EnTete";
import { FormulaireClassement } from "@/features/choix-filiere/components/FormulaireClassement";
import { CampagneClose } from "@/features/choix-filiere/components/CampagneClose";
import { NonConcerne } from "@/features/choix-filiere/components/NonConcerne";
import { getBrand } from "@/lib/brand";
import { vocabulaire } from "@/lib/vocabulaire";

export const metadata = { title: "Espace étudiant · Choix de filière" };

export const dynamic = "force-dynamic";

export default async function PageChoixFiliere() {
  await requireStudent();
  const brand = await getBrand();
  const etudiant = await etudiantCourant();
  const campagne = await campagneActive();
  // Restriction côté serveur : un étudiant non concerné (ou une campagne
  // retirée par l'administration) n'accède jamais à la page, même par URL.
  if (!peutVoirChoixFiliere(etudiant, campagne)) notFound();
  const classement = await dernierClassement(campagne!.id, etudiant!.id);
  const maintenant = new Date();
  const etat = construireEtat(etudiant!, campagne, classement, maintenant);

  return (
    <div className="page cf-page bg-white">
      {etat.statut === "non-concerne" ? (
        <NonConcerne />
      ) : etat.statut === "cloture" ? (
        <>
          <EnTete
            titre={vocabulaire(brand.profilEtablissement).orientationTitre}
            statut={etat.statut}
            ouvertureLe={etat.ouvertureLe}
            clotureLe={etat.clotureLe}
            maintenant={maintenant}
          />
          <CampagneClose
            filieres={etat.filieres}
            valideLe={etat.valideLe}
            clotureLe={etat.clotureLe}
          />
        </>
      ) : (
        <FormulaireClassement
          etat={etat}
          titre={vocabulaire(brand.profilEtablissement).orientationTitre}
          maintenant={maintenant}
        />
      )}
    </div>
  );
}
