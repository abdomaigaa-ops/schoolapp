import { adapter } from "@/lib/adapter";
import { requireStudent } from "@/lib/session";
import { vocabulaire, enteteArgs } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";
import { getBrand } from "@/lib/brand";
import { periodeCouranteEtudiant } from "@/lib/inscription-courante";

import { AbsencesView } from "./absences-view";
import { AbsencesLmdView, type AbsenceLmdView } from "./absences-lmd-view";
import { politiqueDepuisMarque, echeanceJustification, type CompteurEcueModalite, type ModaliteAbsence, type StatutAbsenceLmd } from "@/lib/absences-rules";
import { textePiecesLmd, texteOriginalLmd } from "@/lib/absences-lmd-traitement";
import { getAbsencesLmdEtudiant } from "@/features/absences/server/absence-service";

export const metadata = { title: "Espace étudiant · Absences" };

const MODALITES_LMD: ModaliteAbsence[] = ["CM", "TD", "TP", "CC", "EXAMEN"];
const STATUTS_LMD: StatutAbsenceLmd[] = ["NON_JUSTIFIEE", "EN_ATTENTE", "JUSTIFIEE", "REFUSEE"];

function estModalite(v: string | null): v is ModaliteAbsence {
  return !!v && (MODALITES_LMD as string[]).includes(v);
}

function estStatutLmd(v: string | null): v is StatutAbsenceLmd {
  return !!v && (STATUTS_LMD as string[]).includes(v);
}

export const dynamic = "force-dynamic";

export default async function AbsencesPage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const voc = vocabulaire(brand.profilEtablissement);
  const st = structureEtudiant({ program: student.program, level: student.level }, brand.profilEtablissement, brand.extra?.structure as never);
  const years = await adapter.getYears(student.id);
  const periode = await periodeCouranteEtudiant(student.id);
  const year = years[0] ?? periode.year;
  const semester = periode.semester;
  const absences = await adapter.getAbsences(student.id, year);
  const convocation = await adapter.getConvocation(student.id);

  // Profil LMD : écran dédié, compteurs précalculés (étape 1) lus tels quels.
  // Le profil école garde l'écran et le comptage global inchangés.
  if (brand.profilEtablissement === "UNIVERSITE_LMD") {
    const politique = politiqueDepuisMarque(brand);
    const { compteurs: compteursBruts, absences: absencesBrutes } = await getAbsencesLmdEtudiant(student.id);
    const compteurs: CompteurEcueModalite[] = compteursBruts
      .filter((c) => estModalite(c.modalite))
      .map((c) => ({
        ecueCode: c.ecueCode,
        codeModule: c.codeModule,
        modalite: c.modalite as ModaliteAbsence,
        tolerance: c.tolerance,
        nonJustifiees: c.nonJustifiees,
        comptees: c.comptees,
        enAttente: c.enAttente,
        justifiees: c.justifiees,
        refusees: c.refusees,
        consequence: (c.consequence as CompteurEcueModalite["consequence"]) ?? null,
        defaillant: c.defaillant,
        bloqueValidationMatiere: c.bloqueValidationMatiere,
        bloqueModule: c.bloqueModule,
        bloqueCompensation: c.bloqueCompensation,
        echeanceJustif: c.echeanceJustif,
        delaiDepasse: c.delaiDepasse,
        niveau: (c.niveau as CompteurEcueModalite["niveau"]) ?? "VERT",
      }));
    const parId = new Map(absences.map((a) => [a.id, a]));
    const maintenant = new Date();
    const absencesLmd: AbsenceLmdView[] = absencesBrutes
      .map((r) => {
        const base = parId.get(r.id);
        if (!base) return null;
        const modalite = estModalite(r.modalite) ? r.modalite : null;
        const regle = modalite && politique ? politique.modalites[modalite] : null;
        // Échéance propre à CHAQUE absence (enregistrement + délai de la
        // modalité, calculés par le serveur) — pas celle du compteur.
        const echeance = regle ? echeanceJustification(r.enregistreeLe ?? r.date, regle) : null;
        const statutLmd = estStatutLmd(r.statutLmd) ? r.statutLmd : null;
        const delaiDepasse =
          statutLmd === "NON_JUSTIFIEE" && echeance !== null
            ? maintenant.getTime() > echeance.getTime()
            : false;
        return {
          ...base,
          modalite,
          statutLmd,
          echeanceJustif: echeance ? echeance.toISOString() : null,
          delaiDepasse,
          delaiH: regle ? regle.delaiJustifH : null,
          textePieces: textePiecesLmd(regle ? regle.delaiJustifH : null),
          texteOriginal: politique?.justificatifOriginalRequis
            ? texteOriginalLmd(regle ? regle.delaiJustifH : null)
            : null,
        };
      })
      .filter((x): x is AbsenceLmdView => x !== null);
    return (
      <AbsencesLmdView
        program={voc.entetePage(enteteArgs(student, st, year, semester))}
        typesSeance={voc.typesSeance}
        absences={absencesLmd}
        compteurs={politique ? compteurs : []}
        nonConfigure={!politique}
      />
    );
  }

  return (
    <AbsencesView
      studentId={student.id}
      program={voc.entetePage(enteteArgs(student, st, year, semester))}
      year={year}
      semester={semester}
      typesSeance={voc.typesSeance}
      absences={absences}
      convocation={convocation}
    />
  );
}
