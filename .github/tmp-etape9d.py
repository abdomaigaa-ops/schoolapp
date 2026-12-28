from pathlib import Path

def rep(path, old, new):
    p = Path(path); s = p.read_text()
    assert old in s, (path, old[:50])
    p.write_text(s.replace(old, new))

rep("src/app/enseignant/profil/page.tsx",
    '<span className="min-w-0 max-w-[46%] text-[13px] text-[#4B5563]">{row.label} :</span>',
    '<span className="shrink-0 text-[13px] text-[#4B5563]">{row.label} :</span>')
rep("src/app/enseignant/profil/page.tsx",
    '                  className="min-w-0 flex-1 text-right text-[14px] leading-snug"',
    '                  className="text-right text-[14px] leading-snug"')
rep("src/app/enseignant/profil/page.tsx",
    '                    overflowWrap: "anywhere",\n                  }}\n                >\n                  {row.value}\n                </span>',
    '                  }}\n                >\n                  {row.label === "Adresse professionnelle" && row.value.includes("@") ? (\n                    <>\n                      {row.value.split("@")[0]}@<wbr />\n                      {row.value.split("@").slice(1).join("@")}\n                    </>\n                  ) : (\n                    row.value\n                  )}\n                </span>')
rep("src/app/(app)/annonces/annonces-view.tsx",
    '            : `Actualités de l’${schoolName}`}{" "}• {academicYear}',
    '            : `Actualités de l’${schoolName}`}{academicYear ? ` • ${academicYear}` : ""}')
print("etape9d ok")
