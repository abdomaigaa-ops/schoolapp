"use server";

import { revalidatePath } from "next/cache";
import { getCurrentStudent } from "@/lib/session";
import { deposerJustificatifLmdEtudiant } from "@/features/absences/server/absence-service";
import { getBrand } from "@/lib/brand";
import { politiqueDepuisMarque } from "@/lib/absences-rules";

/**
 * Dépôt d'un justificatif LMD (prompt 2/2, étape 3) — profil
 * UNIVERSITE_LMD uniquement. L'école garde `justifyAbsenceAction`
 * dans actions.ts, inchangé.
 *
 * Le serveur vérifie le délai : dépôt refusé (409) après l'échéance
 * sauf dérogation du secrétariat. L'acceptation ou le refus par la
 * scolarité (`traiterJustificatifLmd`) n'est PAS exposé ici : aucun
 * étudiant ne peut se valider lui-même.
 */
export async function deposerJustificatifLmdAction(formData: FormData) {
  const absenceId = String(formData.get("absenceId") ?? "");
  const motifCode = String(formData.get("motifCode") ?? "");
  const session = await getCurrentStudent();
  if (!session || !absenceId) {
    return { success: false, status: 401, error: "Session expirée. Reconnectez-vous." };
  }
  const brand = await getBrand();
  if (brand.profilEtablissement !== "UNIVERSITE_LMD") {
    return { success: false, status: 403, error: "Absence introuvable." };
  }
  // Pièces : même liste blanche que l'école, 10 Mo max, 5 fichiers max.
  const ALLOWED_EXT = ["png", "jpg", "jpeg", "webp", "heic", "heif", "pdf", "doc", "docx", "odt"];
  const MAX_FILES = 5;
  const MAX_BYTES = 10 * 1024 * 1024;
  const entries = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (entries.length > MAX_FILES) {
    return { success: false, status: 400, error: `Maximum ${MAX_FILES} fichiers.` };
  }
  for (const f of entries) {
    const ext = f.name.toLowerCase().split(".").pop() ?? "";
    if (!ALLOWED_EXT.includes(ext)) {
      return { success: false, status: 400, error: `Format non accepté : ${f.name}` };
    }
    if (f.size > MAX_BYTES) {
      return { success: false, status: 400, error: `Fichier trop lourd : ${f.name}` };
    }
  }
  const politique = politiqueDepuisMarque(brand);
  if (!politique) {
    return { success: false, status: 409, error: "Politique d'absences non configurée." };
  }
  const res = await deposerJustificatifLmdEtudiant({
    studentId: session.id,
    absenceId,
    motifCode,
    nbPieces: entries.length,
    politique,
    par: session.studentNumber,
  });
  if (!res.ok) return { success: false, status: res.status, error: res.error };
  revalidatePath("/absences");
  revalidatePath("/notifications");
  revalidatePath("/tableau-de-bord");
  return { success: true, files: entries.length };
}
