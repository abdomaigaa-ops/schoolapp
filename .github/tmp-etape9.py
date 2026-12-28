from pathlib import Path
import re

def rep(path, old, new):
    p = Path(path); s = p.read_text()
    assert old in s, (path, old[:50])
    p.write_text(s.replace(old, new))

# 1. Pluriel « Supports de cours » partout (src + tests).
for base in ("src", "tests"):
    for p in Path(base).rglob("*"):
        if p.suffix not in (".ts", ".tsx"):
            continue
        s = p.read_text()
        if "Support de cours" in s:
            p.write_text(s.replace("Support de cours", "Supports de cours"))

# 2. Etudiant : pied de page coherent, sous-titre annonces.
rep("src/app/(app)/tableau-de-bord/page.tsx",
    "          {brand.appName} {brand.schoolName} © {new Date().getFullYear()}",
    "          {brand.espaces.etudiant}")
p = Path("src/app/(app)/annonces/annonces-view.tsx"); s = p.read_text()
old = "          Actualités de {schoolName} • {academicYear}"
new = '''          {/^espace\\b/i.test(schoolName)
            ? `Actualités de l’${schoolName.charAt(0).toLowerCase()}${schoolName.slice(1)}`
            : `Actualités de l’${schoolName}`}{" "}• {academicYear}'''
assert old in s
p.write_text(s.replace(old, new))

# 3. Enseignant : profil, compteur notes, etat vide des notes.
rep("src/app/enseignant/profil/page.tsx",
    '<span className="shrink-0 text-[13px] text-[#4B5563]">{row.label} :</span>',
    '<span className="min-w-0 text-[13px] text-[#4B5563]">{row.label} :</span>')
rep("src/app/enseignant/profil/page.tsx",
    '                  className="text-right text-[14px] leading-snug"\n                  style={{',
    '                  className="min-w-0 flex-1 text-right text-[14px] leading-snug"\n                  style={{')
rep("src/lib/teacher-dashboard.ts",
    'where: { responsableId: teacherId, statut: "a_saisir" },',
    'where: { responsableId: teacherId, type: "EVAL", statut: "a_saisir" },')
p = Path("src/app/enseignant/notes/teacher-notes.tsx"); s = p.read_text()
old = '''      <TableScroller
        cols={["15%", "17%", "29%", "18%", "16%", "20px"]}'''
new = '''      {evaluations.length === 0 ? (
        <div className="flex-1 bg-white">
          <p className="py-10 text-center text-[13px] text-[#5f7083]">
            Aucune feuille de notes ne vous est affectée pour ce semestre.
          </p>
        </div>
      ) : (
      <TableScroller
        cols={["15%", "17%", "29%", "18%", "16%", "20px"]}'''
assert old in s; s = s.replace(old, new)
old = '''      </TableScroller>
      {evaluations.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12px] text-[#5f7083]">
          Aucune feuille de notes ne vous est affectée pour ce semestre.
        </p>
      ) : null}'''
new = '''      </TableScroller>
      )}'''
assert old in s; p.write_text(s.replace(old, new))

# 4. Donnees demo : feuille EVAL de l'enseignant, doctorant capture avec affectation.
p = Path("prisma/seed-uam.mjs"); s = p.read_text()
old = '    {id:"eval_tp_2",responsableId:teacher1.id,ue:"INF-303-1",ueTitre:"Programmation et structures de données",type:"TP",groupe:"1",intitule:"TP 2 — Algorithmes de tri",etudiants:JSON.stringify(etudiantsTp1),statut:"a_saisir"},\n  ]});'
new = '    {id:"eval_tp_2",responsableId:teacher1.id,ue:"INF-303-1",ueTitre:"Programmation et structures de données",type:"TP",groupe:"1",intitule:"TP 2 — Algorithmes de tri",etudiants:JSON.stringify(etudiantsTp1),statut:"a_saisir"},\n    {id:"eval_ev_1",responsableId:teacher1.id,ue:"MAT-301-1",ueTitre:"Algèbre linéaire",type:"EVAL",groupe:"Groupe MPI-2",intitule:"Examen final",etudiants:JSON.stringify(etudiantsTp1),statut:"a_saisir"},\n  ]});'
assert old in s; p.write_text(s.replace(old, new))
for f in ("tests/e2e/captures-espaces.spec.ts", ".github/workflows/captures-espaces.yml"):
    p = Path(f); s = p.read_text()
    assert "ETU2200031" in s
    p.write_text(s.replace("ETU2200031", "ETU2200035"))
print("etape9 ok")
