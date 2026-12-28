import re
from pathlib import Path

IMPORT = 'import { BoutonRetour } from "@/components/bouton-retour";\n'

# Vue liste partagée
p = Path("src/app/(app)/annonces/annonces-view.tsx"); s = p.read_text()
assert 'import Link from "next/link";\n' in s
s = s.replace('import Link from "next/link";\n', 'import Link from "next/link";\n' + IMPORT, 1)
old = '  detailBasePath = "/annonces",\n}: {'
assert s.count(old) == 1
s = s.replace(old, '  detailBasePath = "/annonces",\n  retourHref,\n}: {')
old = '  detailBasePath?: string;\n}) {'
assert s.count(old) == 1
s = s.replace(old, '  detailBasePath?: string;\n  /** Écran parent du bouton Retour ; absent = pas de bouton. */\n  retourHref?: string;\n}) {')
old = '    <div className="page bg-white">\n      {/* En-tête fixe : titre + pastille de filtre à droite */}'
assert s.count(old) == 1
s = s.replace(old, '    <div className="page bg-white">\n      {retourHref ? <BoutonRetour href={retourHref} /> : null}\n      {/* En-tête fixe : titre + pastille de filtre à droite */}')
p.write_text(s)

# Appelants (listes)
for fichier, parent in [
    ("src/app/doctorant/annonces/page.tsx", "/doctorant"),
    ("src/app/(app)/annonces/page.tsx", "/tableau-de-bord"),
    ("src/app/enseignant/annonces/page.tsx", "/enseignant"),
]:
    p = Path(fichier); s = p.read_text()
    if "detailBasePath" in s:
        m = re.search(r'(\n(\s*)detailBasePath="[^"]+"\n)', s)
        assert m, fichier
        s = s[:m.end(1)] + f'{m.group(2)}retourHref="{parent}"\n' + s[m.end(1):]
    else:
        old = 'initial={initial} />'
        assert s.count(old) == 1, fichier
        s = s.replace(old, f'initial={{initial}} retourHref="{parent}" />')
    p.write_text(s)

# Détails : remplacement des anciens liens, y compris sur plusieurs lignes
for fichier, parent in [
    ("src/app/(app)/annonces/[id]/page.tsx", "/annonces"),
    ("src/app/enseignant/annonces/[id]/page.tsx", "/enseignant/annonces"),
]:
    p = Path(fichier); s = p.read_text()
    motif = re.compile(r'<Link href="' + re.escape(parent) + r'"[^>]*>\s*‹ Retour aux annonces\s*</Link>', re.DOTALL)
    s, n = motif.subn(f'<BoutonRetour href="{parent}" />', s)
    assert n == 1, (fichier, n)
    if 'components/bouton-retour' not in s:
        if 'import Link from "next/link";\n' in s:
            s = s.replace('import Link from "next/link";\n', 'import Link from "next/link";\n' + IMPORT, 1)
        else:
            s = IMPORT + s
    p.write_text(s)
print("retour4b ok")
