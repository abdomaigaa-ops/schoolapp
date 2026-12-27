from pathlib import Path

p = Path("src/app/api/v1/central/sync/route.ts")
s = p.read_text()
s = s.replace('''  "message",
  "signalement",
] as const;''', '''  "message",
  "signalement",
  "affectationCentrale",
  "surveillance",
  "presence",
  "incident",
] as const;''')
s = s.replace('''  signalement: ["slotId", "teacherId", "type", "motif"],
};''', '''  signalement: ["slotId", "teacherId", "type", "motif"],
  affectationCentrale: ["studentId", "ue", "ueTitre", "type", "groupes", "responsableId", "responsableNom", "du", "au", "statut"],
  surveillance: ["intitule", "ue", "ueTitre", "date", "debut", "fin", "salle", "effectif", "surveillants", "consignes"],
  presence: ["surveillanceId", "etudiantId", "statut"],
  incident: ["surveillanceId", "texte", "creePar"],
};''')
s = s.replace('''  "annonce",
] as const;''', '''  "annonce",
  "affectationCentrale",
  "surveillance",
  "presence",
  "incident",
] as const;''')
s = s.replace('''  signalement: ["slotId", "teacherId", "type", "motif", "status", "proposedRoom", "proposedStart", "proposedEnd", "makeupInfo"],
};''', '''  signalement: ["slotId", "teacherId", "type", "motif", "status", "proposedRoom", "proposedStart", "proposedEnd", "makeupInfo"],
  affectationCentrale: ["studentId", "ue", "ueTitre", "type", "responsableId", "responsableNom", "du", "au", "statut"],
  surveillance: ["studentId", "teacherId", "intitule", "ue", "ueTitre", "date", "debut", "fin", "salle", "consignes"],
  presence: ["surveillanceId", "etudiantId", "statut", "enregistrePar"],
  incident: ["surveillanceId", "texte", "pieceJointeId", "creePar"],
};''')
s = s.replace('''  annonce: ["attachmentSize"],
  absence: [],
};''', '''  annonce: ["attachmentSize"],
  surveillance: ["effectif"],
  absence: [],
};''')
s = s.replace('''  if (entite === "message" && "pieces" in donnees && !Array.isArray(donnees.pieces)) return false;''', '''  if (entite === "message" && "pieces" in donnees && !Array.isArray(donnees.pieces)) return false;
  if ((entite === "affectationCentrale" || entite === "surveillance") && "groupes" in donnees && typeof donnees.groupes !== "string") return false;
  if (entite === "presence" && !["PRESENT", "ABSENT"].includes(String(donnees.statut))) return false;''')
p.write_text(s)

p = Path("src/features/synchronisation/server/sync-service.ts")
s = p.read_text()
s = s.replace('''        type: "EVAL",
        groupe: String(d.group ?? ""),
        intitule: String(d.evaluation ?? ""),
        etudiants: typeof d.etudiants === "string" ? d.etudiants : "[]",
        statut: String(d.statut ?? "enregistre"),
      },
      update: {
        responsableId: String(d.teacherId ?? ""),
        ue: String(d.code ?? ""),
        ueTitre: String(d.course ?? ""),
        groupe: String(d.group ?? ""),
        intitule: String(d.evaluation ?? ""),
        etudiants: typeof d.etudiants === "string" ? d.etudiants : "[]",
        statut: String(d.statut ?? "enregistre"),
      },''', '''        type: d.type === "TP" ? "TP" : "EVAL",
        groupe: String(d.group ?? ""),
        intitule: String(d.evaluation ?? ""),
        etudiants:
          typeof d.etudiants === "string"
            ? d.etudiants
            : JSON.stringify(Array.isArray(d.etudiants) ? d.etudiants : []),
        statut: String(d.statut ?? "enregistre"),
      },
      update: {
        responsableId: String(d.teacherId ?? ""),
        ue: String(d.code ?? ""),
        ueTitre: String(d.course ?? ""),
        type: d.type === "TP" ? "TP" : "EVAL",
        groupe: String(d.group ?? ""),
        intitule: String(d.evaluation ?? ""),
        etudiants:
          typeof d.etudiants === "string"
            ? d.etudiants
            : JSON.stringify(Array.isArray(d.etudiants) ? d.etudiants : []),
        statut: String(d.statut ?? "enregistre"),
      },''')
marker = '  if (e.entite === "signalement") {'
blocks = '''  if (e.entite === "affectationCentrale") {
    const id = e.idCentral;
    if (annulation) {
      await db.affectationCentrale.updateMany({ where: { id }, data: { statut: "revoquee" } });
      return;
    }
    const data = {
      studentId: String(d.studentId ?? ""),
      ue: String(d.ue ?? ""),
      ueTitre: String(d.ueTitre ?? ""),
      type: String(d.type ?? "TP"),
      groupes: typeof d.groupes === "string" ? d.groupes : JSON.stringify(Array.isArray(d.groupes) ? d.groupes : []),
      responsableId: String(d.responsableId ?? ""),
      responsableNom: String(d.responsableNom ?? ""),
      du: String(d.du ?? ""),
      au: String(d.au ?? ""),
      statut: String(d.statut ?? "active"),
    };
    await db.affectationCentrale.upsert({ where: { id }, create: { id, ...data }, update: data });
    return;
  }

  if (e.entite === "surveillance") {
    const id = e.idCentral;
    if (annulation) {
      await db.surveillanceCentrale.deleteMany({ where: { id } });
      return;
    }
    const data = {
      studentId: String(d.studentId ?? ""),
      teacherId: d.teacherId ? String(d.teacherId) : null,
      intitule: String(d.intitule ?? ""),
      ue: String(d.ue ?? ""),
      ueTitre: String(d.ueTitre ?? ""),
      date: String(d.date ?? ""),
      debut: String(d.debut ?? ""),
      fin: String(d.fin ?? ""),
      salle: String(d.salle ?? ""),
      effectif: Number(d.effectif ?? 0),
      surveillants: typeof d.surveillants === "string" ? d.surveillants : JSON.stringify(Array.isArray(d.surveillants) ? d.surveillants : []),
      consignes: String(d.consignes ?? ""),
    };
    await db.surveillanceCentrale.upsert({ where: { id }, create: { id, ...data }, update: data });
    return;
  }

  if (e.entite === "presence") {
    const surveillanceId = String(d.surveillanceId ?? "");
    const etudiantId = String(d.etudiantId ?? "");
    if (annulation) {
      await db.presenceSurveillance.deleteMany({ where: { surveillanceId, etudiantId } });
      return;
    }
    const data = {
      statut: String(d.statut ?? "PRESENT"),
      enregistrePar: String(d.enregistrePar ?? ""),
    };
    await db.presenceSurveillance.upsert({
      where: { surveillanceId_etudiantId: { surveillanceId, etudiantId } },
      create: { surveillanceId, etudiantId, ...data },
      update: data,
    });
    return;
  }

  if (e.entite === "incident") {
    const id = e.idCentral;
    if (annulation) {
      await db.incidentSurveillance.deleteMany({ where: { id } });
      return;
    }
    const existant = await db.incidentSurveillance.findUnique({ where: { id } });
    if (existant) return;
    await db.incidentSurveillance.create({
      data: {
        id,
        surveillanceId: String(d.surveillanceId ?? ""),
        texte: String(d.texte ?? ""),
        pieceJointeId: d.pieceJointeId ? String(d.pieceJointeId) : null,
        creePar: String(d.creePar ?? ""),
      },
    });
    return;
  }

  if (e.entite === "signalement") {'''
if blocks not in s and marker in s:
    s = s.replace(marker, blocks)
p.write_text(s)

p = Path("src/features/doctorant/server/central-client.ts")
s = p.read_text()
s = s.replace('''import { db } from "@/lib/db";
import { ErreurApi } from "@/features/encadrement/server/http";''', '''import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ErreurApi } from "@/features/encadrement/server/http";
import { enqueuerSortant } from "@/features/synchronisation/server/sync-service";''')
old = '''          details: JSON.stringify(notes).slice(0, 2000),
        },
      });
    });
    return (await this.getEvaluation(evaluationId))!;'''
new = '''          details: JSON.stringify(notes).slice(0, 2000),
        },
      });
      await enqueuerSortant(
        {
          cle: `note:${evaluationId}:${randomUUID()}`,
          entite: "note",
          idCentral: evaluationId,
          operation: "mettre_a_jour",
          donnees: {
            teacherId: meta.acteurId,
            code: r.ue,
            course: r.ueTitre,
            group: r.groupe,
            evaluation: r.intitule,
            statut: "enregistre",
            notes: etudiants.map((etu) => ({ etudiantId: etu.id, valeur: notes[etu.id] ?? null })),
          },
        },
        tx,
      );
    });
    return (await this.getEvaluation(evaluationId))!;'''
if old in s:
    s = s.replace(old, new)
old = '''    const maintenant = new Date();
    await db.$transaction([
      db.evaluationCentrale.update({
        where: { id: evaluationId },
        data: { statut: "soumis", soumisLe: maintenant, soumisPar: meta.acteurId },
      }),
      db.auditNote.create({
        data: {
          evaluationId,
          action: "soumettre",
          acteurId: meta.acteurId,
          acteurRole: meta.acteurRole,
          details: "",
        },
      }),
    ]);
    return (await this.getEvaluation(evaluationId))!;'''
new = '''    const maintenant = new Date();
    const etudiants = parseJson<{ id: string }[]>(r.etudiants, []);
    const notesRows = await db.noteEvaluation.findMany({ where: { evaluationId } });
    const notes: Record<string, number | null> = {};
    for (const etu of etudiants) notes[etu.id] = null;
    for (const n of notesRows) notes[n.etudiantId] = n.valeur;
    await db.$transaction(async (tx) => {
      await tx.evaluationCentrale.update({
        where: { id: evaluationId },
        data: { statut: "soumis", soumisLe: maintenant, soumisPar: meta.acteurId },
      });
      await tx.auditNote.create({
        data: {
          evaluationId,
          action: "soumettre",
          acteurId: meta.acteurId,
          acteurRole: meta.acteurRole,
          details: "",
        },
      });
      await enqueuerSortant(
        {
          cle: `note:${evaluationId}:${randomUUID()}`,
          entite: "note",
          idCentral: evaluationId,
          operation: "mettre_a_jour",
          donnees: {
            teacherId: meta.acteurId,
            code: r.ue,
            course: r.ueTitre,
            group: r.groupe,
            evaluation: r.intitule,
            statut: "soumis",
            notes: etudiants.map((etu) => ({ etudiantId: etu.id, valeur: notes[etu.id] ?? null })),
          },
        },
        tx,
      );
    });
    return (await this.getEvaluation(evaluationId))!;'''
if old in s:
    s = s.replace(old, new)
old = '''    await db.$transaction(
      Object.entries(presences).map(([etudiantId, statut]) =>
        db.presenceSurveillance.upsert({
          where: { surveillanceId_etudiantId: { surveillanceId, etudiantId } },
          create: { surveillanceId, etudiantId, statut, enregistrePar: acteurId },
          update: { statut, enregistrePar: acteurId, enregistreLe: new Date() },
        }),
      ),
    );
    return this.getPresences(surveillanceId);'''
new = '''    await db.$transaction(async (tx) => {
      for (const [etudiantId, statut] of Object.entries(presences)) {
        await tx.presenceSurveillance.upsert({
          where: { surveillanceId_etudiantId: { surveillanceId, etudiantId } },
          create: { surveillanceId, etudiantId, statut, enregistrePar: acteurId },
          update: { statut, enregistrePar: acteurId, enregistreLe: new Date() },
        });
      }
      await enqueuerSortant(
        {
          cle: `presence:${surveillanceId}:${randomUUID()}`,
          entite: "presence",
          idCentral: surveillanceId,
          operation: "mettre_a_jour",
          donnees: {
            surveillanceId,
            acteurId,
            entries: Object.entries(presences).map(([etudiantId, statut]) => ({ etudiantId, statut })),
          },
        },
        tx,
      );
    });
    return this.getPresences(surveillanceId);'''
if old in s:
    s = s.replace(old, new)
old = '''    const r = await db.incidentSurveillance.create({
      data: { surveillanceId, texte: t.slice(0, 1000), pieceJointeId, creePar: acteurId },
    });
    return {'''
new = '''    const r = await db.$transaction(async (tx) => {
      const cree = await tx.incidentSurveillance.create({
        data: { surveillanceId, texte: t.slice(0, 1000), pieceJointeId, creePar: acteurId },
      });
      await enqueuerSortant(
        {
          cle: `incident:${cree.id}`,
          entite: "incident",
          idCentral: cree.id,
          operation: "creer",
          donnees: { surveillanceId, texte: cree.texte, pieceJointeId, creePar: acteurId },
        },
        tx,
      );
      return cree;
    });
    return {'''
if old in s:
    s = s.replace(old, new)
if "export function getLocalCentralClient" not in s:
    s += '''
const localCentralClient = new LocalCentralClient();

/**
 * Client local unique des écrans doctorant/enseignant : lit et écrit la base
 * locale, sans appel réseau. Les saisies partent par la file sortante.
 */
export function getLocalCentralClient(): LocalCentralClient {
  return localCentralClient;
}
'''
p.write_text(s)
print("patch B ok")
