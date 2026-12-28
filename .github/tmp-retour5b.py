import re
from pathlib import Path

p = Path("src/app/doctorant/emploi-du-temps/[id]/page.tsx")
s = p.read_text()
old = '''          <Link href="/doctorant/emploi-du-temps" className={styles.backLink}>
            ← Emploi du temps
          </Link>
'''
assert old in s
s = s.replace(old, '          <BoutonRetour href="/doctorant/emploi-du-temps" />\n')
if 'components/bouton-retour' not in s:
    s = s.replace('import { DoctorantAppShell } from "../../doctorant-shell";\n', 'import { DoctorantAppShell } from "../../doctorant-shell";\nimport { BoutonRetour } from "@/components/bouton-retour";\n', 1)
p.write_text(s)
print("retour5b ok")
