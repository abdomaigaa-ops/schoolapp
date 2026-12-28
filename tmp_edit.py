import io

def edit(path, reps):
    s = io.open(path, encoding='utf-8').read()
    for old, new in reps:
        if old not in s:
            raise SystemExit('MISSING in ' + path + ': ' + repr(old[:60]))
        s = s.replace(old, new, 1)
    io.open(path, 'w', encoding='utf-8').write(s)

imp_old = 'import { UiSelect } from "@/components/ui-select";'
imp_new = imp_old + '\nimport { EnTetePilote } from "@/components/en-tete-pilote";'

open_old = '''      {/* En-t\u00eate fixe */}
      <div className="page-head notes-toolbar px-4 pb-2 pt-3">
        <div className="edt-head">
          <div className="edt-head-row">
            <h1 className="page-title whitespace-nowrap">Absences</h1>
            <div className="relative shrink-0">'''
open_new = '''      <EnTetePilote
        title="Absences"
        subtitle={program}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
        right={
          <div className="relative shrink-0">'''
close_old = '''            </div>
          </div>
          <p className="muted edt-sub mt-0.5">
            {program}
          </p>
        </div>
      </div>

      {/* Tableau : en-t\u00eate fixe, seules les lignes d\u00e9filent */}'''
close_new = '''            </div>
        }
      />

      {/* Tableau : en-t\u00eate fixe, seules les lignes d\u00e9filent */}'''

edit('src/app/(app)/absences/absences-lmd-view.tsx', [(imp_old, imp_new), (open_old, open_new), (close_old, close_new)])

n_imp_old = 'import { announceUnread } from "@/components/notification-badge";'
n_imp_new = n_imp_old + '\nimport { EnTetePilote } from "@/components/en-tete-pilote";'
n_sig_old = '''  initialUnreadTotal: number;
  /** Espace qui affiche l'\u00e9cran : les liens restent dans le m\u00eame espace. */'''
n_sig_new = '''  initialUnreadTotal: number;
  backHref?: string;
  backParent?: string;
  /** Espace qui affiche l'\u00e9cran : les liens restent dans le m\u00eame espace. */'''
n_des_old = '''  initialUnreadTotal,
  space = "etudiant",
  typesDisponibles,
}: {'''
n_des_new = '''  initialUnreadTotal,
  backHref,
  backParent,
  space = "etudiant",
  typesDisponibles,
}: {'''
n_open_old = '''      {/* En-t\u00eate fixe : titre + pastille de filtre \u00e0 droite */}
      <div className="page-head notif-head pl-2 pr-4 pb-2 pt-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="page-title whitespace-nowrap">Notifications</h1>
          <div className="relative shrink-0">'''
n_open_new = '''      <EnTetePilote
        title="Notifications"
        subtitle={subtitle}
        backHref={backHref}
        backParent={backParent}
        right={
          <div className="relative shrink-0">'''
n_close_old = '''              </>
            )}
          </div>
        </div>
        <p className="muted mt-0.5 truncate">{subtitle}</p>
      </div>

      {/* Liste native : seule zone d\u00e9filante, aucun cadre */}'''
n_close_new = '''              </>
            )}
          </div>
        }
      />

      {/* Liste native : seule zone d\u00e9filante, aucun cadre */}'''

edit('src/app/(app)/notifications/notifications-view.tsx', [(n_imp_old, n_imp_new), (n_sig_old, n_sig_new), (n_des_old, n_des_new), (n_open_old, n_open_new), (n_close_old, n_close_new)])

edit('src/app/(app)/notifications/page.tsx', [('''      initialUnreadTotal={totals.unread}
      typesDisponibles={types}
    />''', '''      initialUnreadTotal={totals.unread}
      typesDisponibles={types}
      backHref="/tableau-de-bord"
      backParent="Tableau de bord"
    />''')])
print('EDITS OK')
