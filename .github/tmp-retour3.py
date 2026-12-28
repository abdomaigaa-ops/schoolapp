from pathlib import Path

IMPORT = 'import { BoutonRetour } from "@/components/bouton-retour";\n'

p = Path("src/app/(app)/notifications/notifications-view.tsx"); s = p.read_text()
s = s.replace('import Link from "next/link";\n', 'import Link from "next/link";\n' + IMPORT, 1)
old = '  space = "etudiant",\n  typesDisponibles,\n}: {'
assert s.count(old) == 1
s = s.replace(old, '  space = "etudiant",\n  typesDisponibles,\n  retourHref,\n}: {')
old = '  typesDisponibles?: string[];\n}) {'
assert s.count(old) == 1
s = s.replace(old, '  typesDisponibles?: string[];\n  /** Écran parent du bouton Retour ; absent = pas de bouton. */\n  retourHref?: string;\n}) {')
old = '    <div className="page bg-white">\n      {/* En-tête fixe : titre + pastille de filtre à droite */}'
assert s.count(old) == 1
s = s.replace(old, '    <div className="page bg-white">\n      {retourHref ? <BoutonRetour href={retourHref} /> : null}\n      {/* En-tête fixe : titre + pastille de filtre à droite */}')
p.write_text(s)

for fichier, parent in [
    ("src/app/doctorant/notifications/page.tsx", "/doctorant"),
    ("src/app/(app)/notifications/page.tsx", "/tableau-de-bord"),
]:
    p = Path(fichier); s = p.read_text()
    old = 'typesDisponibles={types}\n'
    assert s.count(old) == 1, fichier
    s = s.replace(old, f'typesDisponibles={{types}}\n        retourHref="{parent}"\n')
    p.write_text(s)
print("retour3 ok")
