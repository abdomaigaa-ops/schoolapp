from pathlib import Path

IMP = 'import { EnTetePilote } from "@/components/en-tete-pilote";\n'


def read(p):
    return Path(p).read_text()


def write(p, s):
    Path(p).write_text(s)


def rep(s, old, new, count=1):
    assert s.count(old) == count, (old[:80], s.count(old))
    return s.replace(old, new)


# --- 1. emploi-du-temps/[slotId]/page.tsx ---------------------------------
p = "src/app/enseignant/emploi-du-temps/[slotId]/page.tsx"
s = read(p)
s = rep(s, 'import { EspacePied } from "@/components/espace-pied";\n',
        'import { EspacePied } from "@/components/espace-pied";\n' + IMP)
start = s.index('        <header className={styles.detailHead}>')
end = s.index('        </header>\n', start) + len('        </header>\n')
new_header = '''        <EnTetePilote
          title={slot.course.title}
          subtitle={`${slot.course.code} · ${roleLabel(slot.kind)} · ${slotDetailContext(slot)}`}
          backHref="/enseignant/emploi-du-temps"
          backParent="Emploi du temps"
        />
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 2. appel-view.tsx -----------------------------------------------------
p = "src/app/enseignant/emploi-du-temps/[slotId]/appel/appel-view.tsx"
s = read(p)
s = rep(s, 'import { EspacePied } from "@/components/espace-pied";\n',
        'import { EspacePied } from "@/components/espace-pied";\n' + IMP)
if 'Link' not in s.replace('import Link from "next/link";\n', ''):
    s = rep(s, 'import Link from "next/link";\n', '')
start = s.index('        <header className={styles.appelHead}>')
end = s.index('        </header>\n', start) + len('        </header>\n')
new_header = '''        <EnTetePilote
          title="Faire l'appel"
          subtitle={subtitle}
          backHref={`/enseignant/emploi-du-temps/${slot.id}`}
          backParent="Détail de la séance"
          right={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSearch}
                aria-label={searchOpen ? "Fermer la recherche" : "Rechercher un étudiant"}
                aria-expanded={searchOpen}
                className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleActive : ""}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
              <div className={styles.searchDesktop}>{searchField(true)}</div>
            </div>
          }
        />
        {searchOpen ? (
          <div className={`${styles.searchMobile} px-4`}>
            {searchField(false)}
            <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={styles.searchClose}>
              ×
            </button>
          </div>
        ) : null}
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 3. signalement-form.tsx ----------------------------------------------
p = "src/app/enseignant/emploi-du-temps/[slotId]/signalement/signalement-form.tsx"
s = read(p)
s = rep(s, 'import Link from "next/link";\n', 'import Link from "next/link";\n' + IMP)
start = s.index('      <header className={styles.detailHead}>')
end = s.index('      </header>\n', start) + len('      </header>\n')
new_header = '''      <EnTetePilote
        title="Signaler un changement"
        subtitle="Envoyé à l'administration, qui valide et informe les étudiants."
        backHref={`/enseignant/emploi-du-temps/${slotId}`}
        backParent="Détail de la séance"
      />
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 4. surveillances-ui.tsx (liste partagée) ------------------------------
p = "src/features/surveillances/components/surveillances-ui.tsx"
s = read(p)
s = rep(s, '''export function SurveillancesListeView({
  basePath,
  titre,
  sousTitre,
  liste,
  texteVide,
}: {
  basePath: string;
  titre: string;
  sousTitre: string;
  liste: SurveillanceView[];
  texteVide: string;
}) {''', '''export function SurveillancesListeView({
  basePath,
  titre,
  sousTitre,
  liste,
  texteVide,
  backHref,
  backParent,
}: {
  basePath: string;
  titre: string;
  sousTitre: string;
  liste: SurveillanceView[];
  texteVide: string;
  backHref?: string;
  backParent?: string;
}) {''')
start = s.index('      <header className={styles.head}>')
end = s.index('      </header>\n', start) + len('      </header>\n')
new_header = '''      <EnTetePilote
        title={titre}
        subtitle={sousTitre}
        backHref={backHref}
        backParent={backParent}
        right={
          <div className={styles.headRow}>
            <button
              type="button"
              onClick={toggleSearch}
              aria-label={searchOen ? "Fermer la recherche" : "Rechercher une surveillance"}
              aria-expanded={searchOen}
              className={`${styles.searchToggle} ${searchOpen ? styles.searchToggleActive : ""}`}
            >
              <SearchIcon size={18} />
            </button>
            <div className={styles.searchDesktop}>
              <SearchField
                query={query}
                setQuery={setQuery}
                placeholder="Matière, date ou salle"
                ariaLabel="Rechercher une surveillance par matière, date ou salle"
              />
            </div>
          </div>
        }
      />
      {searchOpen ? (
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 16px 8px" }}>
          <SearchField
            inputRef={searchInputRef}
            query={query}
            setQuery={setQuery}
            placeholder="Matière, date ou salle"
            ariaLabel="Rechercher une surveillance par matière, date ou salle"
          />
          <button type="button" onClick={closeSearch} aria-label="Fermer la recherche" className={styles.searchClose}>
            ×
          </button>
        </div>
      ) : null}
'''
s = s[:start] + new_header + s[end:]
write(p, s)

# --- 5. page surveillances enseignant : passer le parent --------------------
p = "src/app/enseignant/surveillances/page.tsx"
s = read(p)
s = rep(s, '''          texteVide="Aucune surveillance affectée."
     ''', '''          texteVide="Aucune surveillance affectée."
          backHref="/enseignant"
          backParent="Tableau de bord"
     ''')
write(p, s)

print("OK teacher2")
