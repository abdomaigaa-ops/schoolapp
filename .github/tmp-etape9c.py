from pathlib import Path

def rep(path, old, new):
    p = Path(path); s = p.read_text()
    assert old in s, (path, old[:50])
    p.write_text(s.replace(old, new))

rep("src/app/enseignant/profil/page.tsx",
    '<span className="min-w-0 text-[13px] text-[#4B5563]">{row.label} :</span>',
    '<span className="min-w-0 max-w-[46%] text-[13px] text-[#4B5563]">{row.label} :</span>')
rep("src/app/(app)/annonces/annonces-view.tsx",
    '<p className="muted mt-0.5 truncate">',
    '<p className="muted mt-0.5">')
print("etape9c ok")
