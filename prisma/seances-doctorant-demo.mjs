/**
 * Séances hebdomadaires de démonstration des affectations doctorant (UAM).
 * Appelée par prisma/configuration-demo.mjs pour le profil UAM.
 */
export async function seedSeancesDoctorantDemo(db) {
  await db.seanceDoctorant.deleteMany();
  await db.seanceDoctorant.createMany({
    data: [
      {
        id: "sea_aff_204_1",
        affectationId: "aff_204",
        ordre: 1,
        jour: "lundi",
        debut: "08:00",
        fin: "10:00",
        salle: "Labo info 2",
        groupe: "1",
      },
      {
        id: "sea_aff_204_2",
        affectationId: "aff_204",
        ordre: 2,
        jour: "mercredi",
        debut: "14:00",
        fin: "16:00",
        salle: "Labo info 2",
        groupe: "1",
      },
      {
        id: "sea_aff_205_1",
        affectationId: "aff_205",
        ordre: 1,
        jour: "jeudi",
        debut: "10:00",
        fin: "12:00",
        salle: "Salle B105",
        groupe: "A",
      },
    ],
  });
}
