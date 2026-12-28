import type { ComponentType } from "react";
import {
  IconeAbsences,
  IconeAnnonces,
  IconeChoixFiliere,
  IconeDocuments,
  IconeEmploiDuTemps,
  IconeHistorique,
  IconeNotes,
  IconeProfil,
  IconeSanctions,
  IconeSupportDeCours,
  IconeTableauDeBord,
} from "./icones";

/**
 * Règle d'état d'une entrée :
 * - "toujours" : entrée toujours active ;
 * - "campagne" : entrée active seulement si la campagne est ouverte ou le
 *   classement validé (sinon grisée, avec la pastille « Inactif »).
 */
export type RegleEtat = "toujours" | "campagne";

export type EntreeMenu = {
  id: string;
  libelle: string;
  route: string;
  regle: RegleEtat;
  Icone: ComponentType<{ size?: number }>;
};

/** Ordre du tiroir : « Mon profil » reste toujours la dernière entrée. */
export const ENTREES_MENU: EntreeMenu[] = [
  { id: "tableau-de-bord", libelle: "Tableau de bord", route: "/tableau-de-bord", regle: "toujours", Icone: IconeTableauDeBord },
  { id: "emploi-du-temps", libelle: "Emploi du temps", route: "/emploi-du-temps", regle: "toujours", Icone: IconeEmploiDuTemps },
  { id: "support-de-cours", libelle: "Supports de cours", route: "/support-de-cours", regle: "toujours", Icone: IconeSupportDeCours },
  { id: "notes", libelle: "Notes & Résultats", route: "/notes", regle: "toujours", Icone: IconeNotes },
  { id: "absences", libelle: "Absences", route: "/absences", regle: "toujours", Icone: IconeAbsences },
  { id: "documents", libelle: "Documents", route: "/documents", regle: "toujours", Icone: IconeDocuments },
  { id: "historique", libelle: "Historique", route: "/historique", regle: "toujours", Icone: IconeHistorique },
  { id: "choix-filiere", libelle: "Choix de filière", route: "/choix-filiere", regle: "campagne", Icone: IconeChoixFiliere },
  { id: "sanctions", libelle: "Sanctions & Convocations", route: "/sanctions", regle: "toujours", Icone: IconeSanctions },
  { id: "annonces", libelle: "Annonces & avis", route: "/annonces", regle: "toujours", Icone: IconeAnnonces },
  { id: "profil", libelle: "Mon profil", route: "/profil", regle: "toujours", Icone: IconeProfil },
];

/** Une entrée est inactive quand sa règle « campagne » n'est pas satisfaite. */
export function entreeInactive(entree: EntreeMenu, campagneActive: boolean): boolean {
  return entree.regle === "campagne" && !campagneActive;
}
