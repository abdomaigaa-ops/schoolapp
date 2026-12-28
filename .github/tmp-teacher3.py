from pathlib import Path

IMP = 'import { EnTetePilote } from "@/components/en-tete-pilote";\n'


def read(p):
    return Path(p).read_text()


def write(p, s):
    Path(p).write_text(s)


def rep(s, old, new, count=1):
    assert s.count(old) == count, (old[:80], s.count(old))
    return s.replace(old, new)


# --- 1. teacher-notifications-view.tsx -------------------------------------
p = "src/features/encadrement/components/teacher-notifications-view.tsx"
s = read(p)
s = rep(s, 'import { announceTeacherUnread } from "@/components/notification-badge";\n',
        'import { announceTeacherUnread } from "@/components/notification-badge";\n' + IMP)
start = s.index('      <div className={styles.notifHead}>')
end = s.index('\n      <div ref={listRef} className={styles.notifScroll}>', start)
block = s[start:end]
# On garde le filtre déroulant tel quel dans la zone de droite.
filtre_start = block.index('          <div className={styles.notifFilterWrap}>')
filtre_end = block.index('          </div>\n        </div>\n        <p className={styles.notifSubtitle}>', filtre_start)
filtre = block[filtre_start:filtre_end + len('          </div>')]
new = '''      <EnTetePilote
        title="Notifications"
        subtitle={subtitle}
        backHref="/enseignant"
        backParent="Tableau de bord"
        right={
''' + "\n".join("    " + line if line.strip() else line for line in filtre.splitlines()) + '''
        }
      />'''
s = s[:start] + new + s[end:]
write(p, s)

# --- 2. encadres-view.tsx ---------------------------------------------------
p = "src/features/encadrement/components/encadres-view.tsx"
s = read(p)
s = rep(s, 'import { TableScroller } from "@/components/table-scroller";\n',
        'import { TableScroller } from "@/components/table-scroller";\n' + IMP)
# Liste : titre + contrôles conservés sous l'en-tête
start = s.index('          <div className={styles.s1Header}>')
end = s.index('          <div className={styles.s1ListBody}>', start)
block = s[start:end]
ctrl_idx = block.index('            <div className={styles.s1Controls}>')
rest = block[ctrl_idx:]
new = '''          <EnTetePilote
            title="Mes encadrés"
            subtitle={`${total} encadré${total > 1 ? "s" : ""}`}
            backHref="/enseignant"
            backParent="Tableau de bord"
          />
          <div className={styles.s1Header} style={{ borderBottom: "none", paddingTop: 6 }}>
''' + rest
s = s[:start] + new + s[end:]
# Détail (espace d'encadrement)
start = s.index('      <header className={styles.s2Header}>')
end = s.index('      </header>\n', start) + len('      </header>\n')
new = '''      <EnTetePilote
        title={nomComplet}
        subtitle={`${detail.encadre.matricule} · ${niveauAnneeCourt(detail.niveau, detail.annee)}`}
        backHref={backHref}
        backParent="Mes encadrés"
      />
'''
s = s[:start] + new + s[end:]
# Jalons (avec action à droite)
start = s.index('      <header className={styles.s2Header}>')
end = s.index('      </header>\n', start) + len('      </header>\n')
new = '''      <EnTetePilote
        title={nomComplet}
        subtitle={`${detail.encadre.matricule} · ${niveauAnneeCourt(detail.niveau, detail.annee)}`}
        backHref={backHref}
        backParent="Mes encadrés"
        right={
          <Link
            href={`/enseignant/encadres/${encodeURIComponent(detail.id)}/reunions/nouvelle`}
            className={styles.s2HeaderAction}
          >
            Planifier une réunion
          </Link>
        }
      />
'''
s = s[:start] + new + s[end:]
write(p, s)

# --- 3. reunion-form.tsx ---------------------------------------------------
p = "src/features/encadrement/components/reunion-form.tsx"
s = read(p)
s = rep(s, 'import Link from "next/link";\n', 'import Link from "next/link";\n' + IMP)
s = rep(s, '    <section className={`page ${styles.root}`}>\n',
        '    <section className={`page ${styles.root}`} data-modifie={dirty ? "true" : undefined}>\n')
start = s.index('      <header className={styles.s3Header}>')
end = s.index('      </header>\n', start) + len('      </header>\n')
new = '''      <EnTetePilote
        title="Planifier une réunion"
        subtitle={`${encadrement.nomComplet} · ${encadrement.niveauLabel}`}
        backHref={retourHref}
        backParent="Espace d'encadrement"
      />
'''
s = s[:start] + new + s[end:]
write(p, s)

# --- 4. documents-view.tsx -------------------------------------------------
p = "src/features/encadrement/components/documents-view.tsx"
s = read(p)
s = rep(s, 'import Link from "next/link";\n', 'import Link from "next/link";\n' + IMP)
start = s.index('        <header className="page-head flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 pb-1 pt-1 md:px-8">')
end = s.index('        </header>\n', start) + len('        </header>\n')
new = '''        <EnTetePilote
          title={dossierCourant.nom}
          subtitle={`${nomComplet} · ${niveau} · ${accordElement(total)}`}
          backHref={basePath}
          backParent="Documents"
        />
'''
s = s[:start] + new + s[end:]
start = s.index('        <header className="page-head flex items-center gap-3 px-4 pb-1 pt-1 md:px-8">')
end = s.index('        </header>\n', start) + len('        </header>\n')
new = '''        <EnTetePilote
          title="Documents"
          backHref={retourHref}
          backParent="Espace d'encadrement"
        />
'''
s = s[:start] + new + s[end:]
write(p, s)

print("OK teacher3")
