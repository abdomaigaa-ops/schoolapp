/**
 * Configuration de démonstration écrite en base (marque, calendrier, règles).
 * Mêmes valeurs pour les deux profils, sauf les règles propres au profil.
 * Appelée par prisma/seed.mjs avant le jeu de données.
 */
import { seedSeancesDoctorantDemo } from "./seances-doctorant-demo.mjs";

export function documentConfigurationDemo(profil) {
  return {
    profilEtablissement: profil,
    appName: "U-Connect",
    schoolName: "Université Abdou Moumouni",
    schoolFullName: "Université Abdou Moumouni",
    tagline: "Accès unifié pour les étudiants, enseignants et la scolarité",
    legalLine: "CNDP n° A-GS-21/2023",
    espaces: {
      etudiant: "U-Connect · Espace étudiant",
      enseignant: "U-Connect · Espace professionnel enseignant",
      doctorant: "U-Connect · Espace doctorant",
    },
    extra: {
      // Seuils et règles d'absences du profil LMD : valeurs de DÉMONSTRATION,
      // envoyées comme une configuration centrale. La production ne porte
      // aucune matrice par défaut : sans ce document, « non configuré ».
      ...(profil === "UNIVERSITE_LMD"
        ? {
            politiqueAbsences: {
              comptage: "PAR_ECUE",
              modalites: {
                CM: {
                  suivi: false,
                  obligatoire: false,
                  tolerance: null,
                  sanction: "AUCUNE",
                  resultatDefaillant: false,
                  delaiJustifH: null,
                  delaiJustif: "HEURES",
                },
                TD: {
                  suivi: true,
                  obligatoire: true,
                  tolerance: null,
                  toleranceMin: 2,
                  toleranceMax: 3,
                  regleTolerance: "VOLUME_HORAIRE",
                  sanction: "EXCLUSION_EPREUVE",
                  resultatDefaillant: true,
                  delaiJustifH: 72,
                  delaiJustif: "HEURES",
                },
                TP: {
                  suivi: true,
                  obligatoire: true,
                  tolerance: 0,
                  sanction: "NOTE_ZERO_SEANCE",
                  resultatDefaillant: false,
                  delaiJustifH: 72,
                  delaiJustif: "HEURES",
                },
                CC: {
                  suivi: true,
                  obligatoire: true,
                  tolerance: 0,
                  sanction: "ZERO_DEVOIR",
                  resultatDefaillant: false,
                  delaiJustifH: 48,
                  delaiJustif: "HEURES",
                  neutralisable: true,
                },
                EXAMEN: {
                  suivi: true,
                  obligatoire: true,
                  tolerance: 0,
                  sanction: "DEF",
                  resultatDefaillant: true,
                  delaiJustifH: null,
                  delaiJustif: "AVANT_DELIBERATION",
                  rattrapageObligatoire: true,
                  bloqueCompensation: true,
                },
              },
              justificatifsRecevables: [
                "CERTIFICAT_MEDICAL",
                "ACTE_DECES_PARENT_PROCHE",
                "CONVOCATION_OFFICIELLE",
              ],
              boursierSuspension: true,
              justificatifOriginalRequis: false,
              autoConvocation: false,
            },
          }
        : {}),
      calendrier: {
        anneeScolaire: "2026/2027",
        // S3 : 16 semaines, semaine 1 = lundi 5 octobre 2026.
        semestreDebut: "2026-10-05",
        nombreSemaines: 16,
        // La semaine du 14 au 20 décembre 2026 reste la semaine ouverte.
        semaineCourante: 11,
        dateReference: "2026-12-17",
      },
      optionsAccueil: {
        defaut: { annee: "2026/2027", semestre: "Semestre 1" },
        parMatricule: {
          ETU2200035: { annee: "2026/2027", semestre: "Semestre 3" },
          ETU2200034: { annee: "2026/2027", semestre: "Semestre 5" },
          ETU2200031: { annee: "2026/2027", semestre: "Semestre 3" },
        },
      },
      reglesNotation: {
        schema: { poidsCc: 40, poidsTp: 20, poidsExamen: 40 },
        seuilValidation: 10,
        juryPeutRelever: true,
        meilleureSessionRattrapage: true,
        compensationModule: true,
        compensationSemestre: false,
        seuilCompensationSemestre: null,
        statutDefaillantActif: profil === "UNIVERSITE_LMD",
        affichePonderations: profil !== "UNIVERSITE_LMD",
      },
    },
  };
}

/** Semaines pédagogiques de démonstration : S3, 16 semaines, semaine 1 = 5 oct. 2026. */
export function semainesDemo() {
  const debut = new Date(Date.UTC(2026, 9, 5, 12, 0, 0));
  return Array.from({ length: 16 }, (_, i) => {
    const numero = i + 1;
    const d = new Date(debut.getTime() + (numero - 1) * 7 * 86400000);
    const f = new Date(debut.getTime() + ((numero - 1) * 7 + 6) * 86400000);
    return {
      id: `sem-S3-${numero}`,
      semestre: "S3",
      numero,
      dateDebut: d.toISOString().slice(0, 10),
      dateFin: f.toISOString().slice(0, 10),
      affichee: true,
    };
  });
}

export async function seedConfiguration(db, profil) {
  const document = documentConfigurationDemo(profil);
  await db.configurationEtablissement.upsert({
    where: { id: "default" },
    create: { id: "default", document },
    update: { document },
  });
  // Semaines reçues du central (démo) : la liste fait foi côté écrans.
  await db.semainePedagogique.deleteMany();
  await db.semainePedagogique.createMany({ data: semainesDemo() });
  // Séances hebdomadaires de démonstration de l'espace doctorant (profil UAM).
  if (profil === "UNIVERSITE_LMD") await seedSeancesDoctorantDemo(db);
  return document;
}
