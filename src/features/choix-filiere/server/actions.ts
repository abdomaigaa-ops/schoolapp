"use server";

import { refresh } from "next/cache";
import { revalidatePath } from "next/cache";
import {
  ALLOW_EDIT_AFTER_VALIDATION,
  estConcerne,
  estOuverte,
  estPermutationValide,
} from "../domain/rules";
import { campagnePourEtudiant, dernierClassement, enregistrer } from "./repository";
import { etudiantCourant } from "./session";

export type ResultatValidation = { ok: true } | { ok: false; message: string };

const echec = (message: string): ResultatValidation => ({ ok: false, message });

export async function validerClassement(
  filiereIds: unknown,
  versionAttendue: unknown,
): Promise<ResultatValidation> {
  if (
    !Array.isArray(filiereIds) ||
    filiereIds.length > 50 ||
    !filiereIds.every((x) => typeof x === "string") ||
    !Number.isInteger(versionAttendue)
  ) {
    return echec("Données invalides.");
  }
  const etudiant = await etudiantCourant();
  if (!etudiant) return echec("Session expirée. Reconnectez-vous.");
  const campagne = await campagnePourEtudiant(etudiant);
  // 403 : étudiant non concerné.
  if (!estConcerne(etudiant, campagne)) return echec("Vous n'êtes pas concerné(e).");
  // 403 : hors fenêtre, heure du serveur.
  if (!estOuverte(campagne, new Date())) return echec("La période de choix est fermée.");
  // 403 : classement déjà validé (définitif).
  if (!ALLOW_EDIT_AFTER_VALIDATION) {
    const dernier = await dernierClassement(campagne.id, etudiant.id);
    if (dernier?.valideLe) return echec("Classement déjà validé : il ne peut plus être modifié.");
  }
  // 422 : filières manquantes, en double, ou rangs avec trou.
  if (!estPermutationValide(filiereIds as string[], campagne.filieres)) {
    return echec("Classement invalide : chaque filière doit apparaître une seule fois, de 1 à N.");
  }
  const enregistre = await enregistrer(campagne.id, etudiant.id, filiereIds as string[], versionAttendue as number);
  if (!enregistre) {
    refresh();
    return echec("Votre classement a été modifié ailleurs. Vérifiez l'ordre affiché.");
  }
  refresh();
  revalidatePath("/choix-filiere");
  return { ok: true };
}
