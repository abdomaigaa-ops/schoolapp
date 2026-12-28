import re
from pathlib import Path

ECRANS = [
    ("src/app/doctorant/ma-these/page.tsx", "/doctorant"),
    ("src/app/doctorant/ma-these/jalons/page.tsx", "/doctorant/ma-these"),
    ("src/app/doctorant/ma-these/reunions/page.tsx", "/doctorant/ma-these"),
    ("src/app/doctorant/ma-these/documents/page.tsx", "/doctorant/ma-these"),
]

for fichier, parent in ECRANS:
    p = Path(fichier); s = p.read_text()
    motif = re.compile(r'<Link href="' + re.escape(parent) + r'" className="inline-flex min-h-9[^"]*">\s*Retour\s*</Link>')
    s, n = motif.subn(f'<BoutonRetour href="{parent}" />', s)
    assert n >= 1, fichier
    if 'components/bouton-retour' not in s:
        s = s.replace('import Link from "next/link";\n', 'import Link from "next/link";\nimport { BoutonRetour } from "@/components/bouton-retour";\n', 1)
    p.write_text(s)
print("retour1b ok")
