from pathlib import Path
p = Path("src/features/synchronisation/server/sync-service.ts")
s = p.read_text()
old = '''  if (e.entite === "note") {
    const evaluationId = e.idCentral;
    await db.evaluationCentrale.upsert({'''
new = '''  if (e.entite === "note") {
    const evaluationId = e.idCentral;
    if (annulation) {
      await db.noteEvaluation.deleteMany({ where: { evaluationId } });
      await db.evaluationCentrale.deleteMany({ where: { id: evaluationId } });
      return;
    }
    await db.evaluationCentrale.upsert({'''
assert old in s
s = s.replace(old, new)
old = '''    const existant = await db.incidentSurveillance.findUnique({ where: { id } });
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
    return;'''
new = '''    const data = {
      surveillanceId: String(d.surveillanceId ?? ""),
      texte: String(d.texte ?? ""),
      pieceJointeId: d.pieceJointeId ? String(d.pieceJointeId) : null,
      creePar: String(d.creePar ?? ""),
    };
    await db.incidentSurveillance.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    });
    return;'''
assert old in s
s = s.replace(old, new)
p.write_text(s)
print("patch 8b ok")
