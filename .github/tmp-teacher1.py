import re
from pathlib import Path

IMP = 'import { EnTetePilote } from "@/components/en-tete-pilote";\n'


def read(p):
    return Path(p).read_text()


def write(p, s):
    Path(p).write_text(s)


def rep(s, old, new, count=1):
    assert s.count(old) == count, (old[:80], s.count(old))
    return s.replace(old, new)


# --- 1. teacher-tables.tsx -------------------------------------------------
p = "src/app/enseignant/enseignements/teacher-tables.tsx"
s = read(p)
s = rep(s, 'import { EspacePied } from "@/components/espace-pied";\n',
        'import { EspacePied } from "@/components/espace-pied";\n' + IMP)
start = s.index('      <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">')
end = s.index('      </header>\n', start) + len('      </header>\n')
old_header = s[start:end]
assert 'Mes enseignements' in old_header and 'UiSelect' in old_header
new_header = '''      <EnTetePilote
        title="Mes enseignements"
        subtitle="Vos enseignements actifs."
        backHref="/enseignant"
        backParent="Tableau de bord"
        right={
          <UiSelect
            variant="pill"
            value={modality}
            onChange={(v) => setModality(v as (typeof MODALITIES)[number])}
            ariaLabel="Filtrer par modalité"
            options={[
              { value: "ALL", label: "Toutes les modalités" },
              { value: "CM", label: "Cours magistral" },
              { value: "TD", label: "Travaux dirigés" },
              { value: "TP", label: "Travaux pratiques" },
            ]}
          />
        }
      />
'''
s = s[:start] + new_header + s[end:]

# En-tête du détail du groupe
start = s.index('        <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">')
marker = '        </header>\n      ) : ('
end = s.index(marker, start)
new_detail = '''        <>
          <EnTetePilote
            title={assignment.course.title}
            subtitle={`${assignment.course.code} · ${assignment.groupCode} · ${assignment.modality} · ${assignment.academicYear ?? ""} / ${assignment.semester ?? assignment.course?.semester ?? ""}`}
            backHref="/enseignant/enseignements"
            backParent="Mes enseignements"
            right={
              <div className="flex items-center gap-2">
                <div className="hidden items-center md:flex">
                  <input
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Nom ou matricule"
                    aria-label="Rechercher un étudiant par matricule, nom ou prénom"
                    className="lg-input !h-9 !w-[220px] !text-[16px]"
                  />
                </div>
                <button
                  type="button"
                  onClick={toggleSearch}
                  aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un étudiant"}
                  aria-expanded={searchOpen}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:hidden ${searchOpen ? "bg-[var(--brand)] text-white" : "text-[var(--brand)] hover:bg-[var(--brand)]/10"}`}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </button>
              </div>
            }
          />
          {searchOpen && (
            <div className="flex items-center gap-2 px-4 py-1 md:hidden">
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Nom ou matricule"
                aria-label="Rechercher un étudiant par matricule, nom ou prénom"
                className="lg-input !h-9 !text-[16px]"
                autoFocus
              />
              <button
                type="button"
                onClick={() => { setSearchOpen(false); setQuery(""); }}
                aria-label="Fermer la recherche"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10"
              >
                ×
              </button>
            </div>
          )}
        </>
      ) : ('''
s = s[:start] + new_detail + s[end + len(marker):]

s = rep(s, '''        <div className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">
          <p className="muted text-[12px]">Groupe pédagogique affecté</p>
        </div>
''', '''        <EnTetePilote
          title="Étudiants du groupe"
          subtitle="Groupe pédagogique affecté"
          backHref="/enseignant/enseignements"
          backParent="Mes enseignements"
        />
''')
# Link n'est plus utilisé dans ce fichier
if 'Link' not in s.replace('import Link from "next/link";\n', ''):
    s = rep(s, 'import Link from "next/link";\n', '')
write(p, s)

# --- 2. teacher-notes.tsx --------------------------------------------------
p = "src/app/enseignant/notes/teacher-notes.tsx"
s = read(p)
s = rep(s, 'import { EspacePied } from "@/components/espace-pied";\n',
        'import { EspacePied } from "@/components/espace-pied";\n' + IMP)
start = s.index('      <header className="page-head flex items-start justify-between gap-3 border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">')
end = s.index('      </header>\n', start) + len('      </header>\n')
new_header = '''      <EnTetePilote
        title="Notes et évaluations"
        subtitle="Consultation des évaluations et aperçu des feuilles de notes."
        backHref="/enseignant"
        backParent="Tableau de bord"
        right={
          <span className="shrink-0 whitespace-nowrap text-[11px] leading-tight text-[#68798b] sm:text-[12px]">
            2026/2027 · <strong className="font-semibold text-[#16202b]">Semestre 3</strong>
          </span>
        }
      />
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 3. teacher-note-sheet.tsx ---------------------------------------------
p = "src/app/enseignant/notes/teacher-note-sheet.tsx"
s = read(p)
s = rep(s, 'import { EspacePied } from "@/components/espace-pied";\n',
        'import { EspacePied } from "@/components/espace-pied";\n' + IMP)
s = rep(s, 'import Link from "next/link";\n', '')
start = s.index('      <header className="page-head border-b border-[var(--border)] bg-white px-4 py-2 sm:px-6">')
end = s.index('      </header>\n', start) + len('      </header>\n')
new_header = '''      <EnTetePilote
        title="Feuille de notes"
        subtitle={`${EVAL.code} · ${EVAL.course} · ${EVAL.evaluation}`}
        backHref="/enseignant/notes"
        backParent="Mes feuilles de notes"
        right={
          <div className="flex items-center gap-2">
            <div className="hidden items-center md:flex">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nom ou matricule"
                aria-label="Rechercher un étudiant par matricule, nom ou prénom"
                className="lg-input !h-9 !w-[220px] !text-[16px]"
              />
            </div>
            <button
              type="button"
              onClick={toggleSearch}
              aria-label="Rechercher un étudiant"
              aria-expanded={searchOpen}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10 md:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
            <button
              type="button"
              onClick={openImport}
              ref={importerButtonRef}
              disabled={locked}
              aria-label="Importer des notes"
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#e8f1fd] px-2.5 text-[12px] font-semibold text-[#1c3552] hover:bg-[#dbe8fb] disabled:cursor-not-allowed disabled:bg-[#eef1f5] disabled:text-[#9aa7b5]"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
              <span className="hidden sm:inline">Importer des notes</span>
              <span className="sm:hidden">Importer</span>
            </button>
          </div>
        }
      />
      {searchOpen && (
        <div className="flex items-center gap-2 px-4 py-1 md:hidden">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom ou matricule"
            aria-label="Rechercher un étudiant par matricule, nom ou prénom"
            className="lg-input !h-9 !text-[16px]"
            autoFocus
          />
          <button
            type="button"
            onClick={() => { setSearchOpen(false); setQuery(""); }}
            aria-label="Fermer la recherche"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[var(--brand)] hover:bg-[var(--brand)]/10"
          >
            ×
          </button>
        </div>
      )}
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 4. profil/page.tsx ----------------------------------------------------
p = "src/app/enseignant/profil/page.tsx"
s = read(p)
s = rep(s, 'import { Avatar } from "@/components/avatar";\n',
        'import { Avatar } from "@/components/avatar";\n' + IMP)
start = s.index('        <div\n          className="page-head prof-head flex items-center justify-between px-4"')
end = s.index('        </div>\n\n        {/* Tableau clé/valeur', start) + len('        </div>\n')
new_header = '''        <EnTetePilote
          title="Mon profil"
          backHref="/enseignant"
          backParent="Tableau de bord"
          right={
            <Avatar
              photoUrl={null}
              initials={initials}
              name={fullName}
              size={44}
              className="prof-avatar bg-[#1B4F8F] text-white"
              style={{ fontSize: 16 }}
            />
          }
        />
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 5. support-de-cours/page.tsx -----------------------------------------
p = "src/app/enseignant/support-de-cours/page.tsx"
s = read(p)
s = rep(s, 'import { EspacePied } from "@/components/espace-pied";\n',
        'import { EspacePied } from "@/components/espace-pied";\n' + IMP)
start = s.index('        <header className="page-head px-4 pb-2 pt-2 md:px-8">')
end = s.index('        </header>\n', start) + len('        </header>\n')
new_header = '''        <EnTetePilote
          title="Supports de cours"
          subtitle={`${count} matière${count > 1 ? "s" : ""}`}
          backHref="/enseignant"
          backParent="Tableau de bord"
        />
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 6. annonces/[id]/page.tsx --------------------------------------------
p = "src/app/enseignant/annonces/[id]/page.tsx"
s = read(p)
s = rep(s, 'import Link from "next/link";\nimport { BoutonRetour } from "@/components/bouton-retour";\n',
        IMP)
start = s.index('        <header className="page-head pl-3 pr-4 pb-2 pt-3 md:px-8">')
end = s.index('        </header>\n', start) + len('        </header>\n')
new_header = '''        <EnTetePilote
          title={a.title}
          subtitle={`${ANNONCE_CATEGORY_LABEL[a.category]} · ${shortDateTime(a.publishedAt)}`}
          backHref="/enseignant/annonces"
          backParent="Annonces & avis"
        />
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 7. emploi-du-temps/page.tsx ------------------------------------------
p = "src/app/enseignant/emploi-du-temps/page.tsx"
s = read(p)
s = rep(s, '''        loginHref="/enseignant/connexion"
        footerText={brand.espaces.enseignant}
''', '''        loginHref="/enseignant/connexion"
        footerText={brand.espaces.enseignant}
        backHref="/enseignant"
        backParent="Tableau de bord"
''')
write(p, s)

print("OK teacher1")
