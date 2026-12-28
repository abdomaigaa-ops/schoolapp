from pathlib import Path

ECRANS = [
    ("src/app/doctorant/ma-these/page.tsx", "/doctorant"),
    ("src/app/doctorant/ma-these/jalons/page.tsx", "/doctorant/ma-these"),
    ("src/app/doctorant/ma-these/reunions/page.tsx", "/doctorant/ma-these"),
    ("src/app/doctorant/ma-these/documents/page.tsx", "/doctorant/ma-these"),
]

for fichier, parent in ECRANS:
    p = Path(fichier); s = p.read_text()
    old = (
        f'<Link href="{parent}" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-[#1b4a8a] underline">\n'
        '              Retour\n'
        '            </Link>'
    )
    assert old in s, fichier
    if "bouton-retour" not in s:
        s = s.replace('import Link from "next/link";\n', 'import Link from "next/link";\nimport { BoutonRetour } from "@/components/bouton-retour";\n', 1)
    s = s.replace(old, f'<BoutonRetour href="{parent}" />')
    p.write_text(s)
print("retour1 ok")
