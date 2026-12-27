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
      calendrier: {
        anneeScolaire: "2026/2027",
        semestreDebut: "2026-09-28",
        nombreSemaines: 14,
        semaineCourante: 12,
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

export async function seedConfiguration(db, profil) {
  const document = documentConfigurationDemo(profil);
  await db.configurationEtablissement.upsert({
    where: { id: "default" },
    create: { id: "default", document },
    update: { document },
  });
  // Séances hebdomadaires de démonstration de l'espace doctorant (profil UAM).
  if (profil === "UNIVERSITE_LMD") await seedSeancesDoctorantDemo(db);
  return document;
}
