import { db } from "@/lib/db";
import { ErreurApi } from "@/features/encadrement/server/http";
import { getLocalCentralClient, type IncidentView } from "@/features/doctorant/server/central-client";
import { typeFichierDocument } from "@/features/encadrement/server/documents-service";
import type { SurveillanceView } from "@/features/doctorant/domain/capacites";
import { filtrerParPeriodeActive } from "./periodes";

const TAILLE_MAX_PIECE = 10 * 1024 * 1024;

// Évaluation TP de démonstration dont la liste d'étudiants sert de registre
// pour l'appel des surveillances (données seed-uam.mjs : eval_tp_1).
const EVAL_TP_DEMO_ID = "eval_tp_1";

export async function getSurveillancesEnseignant(teacherId: string): Promise<SurveillanceView[]> {
  const liste = await getLocalCentralClient().getSurveillancesEnseignant(teacherId);
  // Visibilité : période de surveillance activée par le central +
  // au moins une surveillance de cette personne dans la période.
  return filtrerParPeriodeActive(liste);
}

async function survAutorisee(teacherId: string, surveillanceId: string): Promise<SurveillanceView> {
  const liste = await getSurveillancesEnseignant(teacherId);
  const surv = liste.find((s) => s.id === surveillanceId);
  if (!surv) throw new ErreurApi(404, "SURVEILLANCE_INTROUVABLE", "Cette surveillance n'existe pas.");
  return surv;
}

export async function getPresencesEnseignant(teacherId: string, surveillanceId: string) {
  await survAutorisee(teacherId, surveillanceId);
  const client = getLocalCentralClient();
  const [enregistre, ev] = await Promise.all([client.getPresences(surveillanceId), client.getEvaluation(EVAL_TP_DEMO_ID)]);
  const etudiants = (ev?.etudiants ?? []).map((e) => {
    const parts = e.nom.trim().split(/\s+/);
    const nom = parts.length > 1 ? parts[parts.length - 1] : e.nom;
    const prenom = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
    return { id: e.id, matricule: e.matricule, nom, prenom };
  });
  const res: Record<string, "PRESENT" | "ABSENT"> = {};
  for (const e of etudiants) res[e.id] = enregistre[e.id] ?? "PRESENT";
  return { enregistre: res, etudiants };
}

export async function enregistrerPresencesEnseignant(
  teacherId: string,
  surveillanceId: string,
  presences: Record<string, "PRESENT" | "ABSENT">,
) {
  await survAutorisee(teacherId, surveillanceId);
  return getLocalCentralClient().enregistrerPresences(surveillanceId, presences, teacherId);
}

export async function getIncidentsEnseignant(teacherId: string, surveillanceId: string): Promise<IncidentView[]> {
  await survAutorisee(teacherId, surveillanceId);
  return getLocalCentralClient().getIncidents(surveillanceId);
}

/** Contrôle et enregistre une pièce jointe d'incident (PDF ou image, 10 Mo max). */
export async function enregistrerPieceIncident(acteurId: string, fichier: File, role = "etudiant"): Promise<string> {
  if (fichier.size > TAILLE_MAX_PIECE) {
    throw new ErreurApi(413, "FICHIER_TROP_VOLUMINEUX", "Pièce jointe trop volumineuse (10 Mo max).");
  }
  const content = Buffer.from(await fichier.arrayBuffer());
  const type = typeFichierDocument(fichier.name, content);
  if (!type || !["PDF", "PNG", "JPEG"].includes(type)) {
    throw new ErreurApi(422, "TYPE_REFUSE", "Format de pièce jointe non autorisé (PDF ou image).");
  }
  const fiche = await db.fichierMessage.create({
    data: {
      nom: fichier.name.slice(0, 180),
      type,
      taille: fichier.size,
      content,
      uploadedPar: `${role}:${acteurId}`,
    },
  });
  return fiche.id;
}

/** Vérifie une pièce jointe déjà téléversée (envoyée en deux temps par l'écran incident). */
export async function verifierPieceIncident(pieceJointeId: string): Promise<void> {
  const f = await db.fichierMessage.findUnique({ where: { id: pieceJointeId } });
  if (!f) throw new ErreurApi(422, "VALIDATION", "Pièce jointe introuvable.");
  if (f.taille > TAILLE_MAX_PIECE) {
    throw new ErreurApi(422, "VALIDATION", "Pièce jointe trop volumineuse (10 Mo max).");
  }
  if (!/^(PDF|PNG|JPEG|JPG|IMAGE)$/i.test(f.type)) {
    throw new ErreurApi(422, "VALIDATION", "Format de pièce jointe non autorisé (PDF ou image).");
  }
}

/** Signalement d'incident avec pièce jointe contrôlée (PDF ou image, 10 Mo max). */
export async function signalerIncidentEnseignant(
  teacherId: string,
  surveillanceId: string,
  texte: string,
  fichier: File | null,
  pieceJointeId: string | null = null,
): Promise<IncidentView> {
  await survAutorisee(teacherId, surveillanceId);
  const t = texte.trim();
  if (!t) throw new ErreurApi(422, "VALIDATION", "Décrivez l'incident.");
  let pieceId: string | null = null;
  if (fichier && fichier.size > 0) {
    pieceId = await enregistrerPieceIncident(teacherId, fichier, "enseignant");
  } else if (pieceJointeId) {
    await verifierPieceIncident(pieceJointeId);
    pieceId = pieceJointeId;
  }
  return getLocalCentralClient().signalerIncident(surveillanceId, t.slice(0, 2000), pieceId, teacherId);
}
