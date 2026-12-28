from pathlib import Path
import re

IMPORT = 'import { BoutonRetour } from "@/components/bouton-retour";\n'

def ajoute_import(s):
    if 'components/bouton-retour' in s:
        return s
    for marqueur in [
        'import { DoctorantAppShell } from "../doctorant-shell";\n',
        'import { DoctorantAppShell } from "../../doctorant-shell";\n',
        'import { DoctorantAppShell } from "../doctorant-shell";\n',
    ]:
        if marqueur in s:
            return s.replace(marqueur, marqueur + IMPORT, 1)
    # fallback: after last import line
    lignes = s.splitlines(keepends=True)
    i = max(i for i, l in enumerate(lignes) if l.startswith('import '))
    lignes.insert(i+1, IMPORT)
    return ''.join(lignes)

# 1. support liste
p = Path("src/app/doctorant/support-de-cours/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('<header className="page-head px-4 pb-2 pt-2 md:px-8">', '<div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>\n      <header className="page-head px-4 pb-2 pt-2 md:px-8">', 1)
p.write_text(s)

# 2. support détail
p = Path("src/app/doctorant/support-de-cours/[courseId]/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('      <TeacherCourseView\n', '      <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant/support-de-cours" /></div>\n      <TeacherCourseView\n', 1)
p.write_text(s)

# 3. surveillances liste
p = Path("src/app/doctorant/surveillances/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('        <SurveillancesListeView\n', '        <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>\n        <SurveillancesListeView\n', 1)
p.write_text(s)

# 4. surveillance détail
p = Path("src/app/doctorant/surveillances/[id]/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('        <SurveillanceConsignesView basePath="/doctorant/surveillances" surv={surv} />', '        <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant/surveillances" /></div>\n        <SurveillanceConsignesView basePath="/doctorant/surveillances" surv={surv} />', 1)
p.write_text(s)

# 5. emploi du temps liste
p = Path("src/app/doctorant/emploi-du-temps/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('      <EmploiDuTempsView\n', '      <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>\n      <EmploiDuTempsView\n', 1)
p.write_text(s)

# 6. emploi du temps détail
p = Path("src/app/doctorant/emploi-du-temps/[id]/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('<header className={styles.detailHeader}>', '<div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant/emploi-du-temps" /></div>\n        <header className={styles.detailHeader}>', 1)
p.write_text(s)

# 7. notes
p = Path("src/app/doctorant/notes/page.tsx"); s = p.read_text()
s = ajoute_import(s)
s = s.replace('      <DoctorantNotesTable\n', '      <div className="px-4 pt-2 md:px-8"><BoutonRetour href="/doctorant" /></div>\n      <DoctorantNotesTable\n', 1)
p.write_text(s)
print("retour5 ok")
