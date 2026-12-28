import re
from pathlib import Path

IMPORT = 'import { BoutonRetour } from "@/components/bouton-retour";\n'

# 1. Détail annonce : remplace l'ancien lien
p = Path("src/app/doctorant/annonces/[id]/page.tsx"); s = p.read_text()
motif = re.compile(r'<Link href="/doctorant/annonces"[^>]*>[^<]*Retour aux annonces</Link>')
s, n = motif.subn('<BoutonRetour href="/doctorant/annonces" />', s)
assert n == 1, ("annonce", n)
s = s.replace('import Link from "next/link";\n', 'import Link from "next/link";\n' + IMPORT, 1)
p.write_text(s)

# 2. Affectations : bouton en tête de page
p = Path("src/app/doctorant/affectations/page.tsx"); s = p.read_text()
marqueur = '<header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">'
assert s.count(marqueur) == 1
s = s.replace(marqueur, '<div className="px-4 pt-2 sm:px-6"><BoutonRetour href="/doctorant" /></div>\n        ' + marqueur, 1)
s = s.replace('import { TableScroller } from "@/components/table-scroller";\n', 'import { TableScroller } from "@/components/table-scroller";\n' + IMPORT, 1)
p.write_text(s)

# 3. Profil : bouton en tête de page
p = Path("src/app/doctorant/profil/page.tsx"); s = p.read_text()
marqueur = '<section className="page bg-white">'
assert s.count(marqueur) == 1
s = s.replace(marqueur, marqueur + '\n        <div className="px-4 pt-2"><BoutonRetour href="/doctorant" /></div>', 1)
s = s.replace('import { Avatar } from "@/components/avatar";\n', 'import { Avatar } from "@/components/avatar";\n' + IMPORT, 1)
p.write_text(s)
print("retour2 ok")
