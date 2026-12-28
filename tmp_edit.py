import io

def edit(path, reps):
    s = io.open(path, encoding='utf-8').read()
    for old, new in reps:
        if old not in s:
            raise SystemExit('MISSING in ' + path + ': ' + repr(old[:70]))
        s = s.replace(old, new, 1)
    io.open(path, 'w', encoding='utf-8').write(s)

# --- profil ---
p_imp_old = 'import { Avatar } from "@/components/avatar";'
p_imp_new = p_imp_old + '\nimport { EnTetePilote } from "@/components/en-tete-pilote";'
p_old = '''      {/* En-t\u00eate compact, une seule rang\u00e9e : titre \u00e0 gauche, photo \u00e0 droite */}
      <div
        className="page-head prof-head flex items-center justify-between px-4"
        style={{ gap: 10, paddingTop: 8, paddingBottom: 8 }}
      >
        <div className="min-w-0">
          <h1 className="page-title" style={{ fontSize: 21, lineHeight: "25px" }}>Mon profil</h1>
        </div>
        <Avatar
          photoUrl={student.photoUrl}
          initials={initials}
          name={fullName}
          size={44}
          className="prof-avatar bg-[#1B4F8F] text-white"
          style={{ fontSize: 16 }}
        />
      </div>'''
p_new = '''      <EnTetePilote
        title="Mon profil"
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
        right={
          <Avatar
            photoUrl={student.photoUrl}
            initials={initials}
            name={fullName}
            size={44}
            className="prof-avatar bg-[#1B4F8F] text-white"
            style={{ fontSize: 16 }}
          />
        }
      />'''
edit('src/app/(app)/profil/page.tsx', [(p_imp_old, p_imp_new), (p_old, p_new)])

# --- sanctions view ---
s_imp_old = 'import { StudentFooter } from "@/components/student-footer";'
s_imp_new = s_imp_old + '\nimport { EnTetePilote } from "@/components/en-tete-pilote";'
s_open_old = '''      {/* En-t\u00eate : titre seul, puis fili\u00e8re / ann\u00e9e \u00e0 gauche et filtre \u00e0 droite */}
      <div
        className="page-head border-b border-[#E1E7EE] px-4 pb-3 pt-3"
        style={{ paddingLeft: 16, paddingRight: 16 }}
      >
        <h1
          className="font-bold leading-tight text-[#16202b]"
          style={{ fontSize: "clamp(1.125rem, 5.6vw, 1.45rem)" }}
        >
          Sanctions &amp; Convocations
        </h1>
        <div className="mt-2 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 text-[13px] leading-[18px] text-[#566579]">
            <p className="break-words">{program}</p>
            <p className="break-words">{yearLine}</p>
          </div>

          <div className="relative shrink-0">'''
s_open_new = '''      <EnTetePilote
        title="Sanctions & Convocations"
        subtitle={`${program} \u00b7 ${yearLine}`}
        backHref="/tableau-de-bord"
        backParent="Tableau de bord"
        right={
          <div className="relative shrink-0">'''
s_close_old = '''              </>
            )}
          </div>
        </div>
      </div>

      {/* Liste des \u00e9l\u00e9ments : lignes cliquables, couleurs altern\u00e9es comme les annonces */}'''
s_close_new = '''              </>
            )}
          </div>
        }
      />

      {/* Liste des \u00e9l\u00e9ments : lignes cliquables, couleurs altern\u00e9es comme les annonces */}'''
edit('src/app/(app)/sanctions/sanctions-view.tsx', [(s_imp_old, s_imp_new), (s_open_old, s_open_new), (s_close_old, s_close_new)])

# --- sanction detail ---
sd_imp_old = 'import Link from "next/link";\nimport { notFound } from "next/navigation";'
sd_imp_new = 'import { notFound } from "next/navigation";\nimport { EnTetePilote } from "@/components/en-tete-pilote";'
sd_old = '''      <header className="page-head pl-3 pr-4 pb-2 pt-3 md:px-8">
        <Link href="/sanctions" className="text-[13px] font-semibold text-[#1B4F8F]">
          \u2039 Retour \u00e0 Sanctions &amp; Convocations
        </Link>
        <h1 className="page-title mt-2 text-[1.375rem] font-bold leading-tight text-[#16202b] md:text-[1.5rem]">
          {e.titre}
        </h1>
        <p className="muted mt-0.5 text-[13px] text-[#5f7083]">
          {e.kind === "CONVOCATION" ? "Convocation" : "Sanction"} \u00b7 {e.statut} \u00b7 {date} \u00b7 {brand.schoolName} \u2022 {academicYear}
        </p>
      </header>'''
sd_new = '''      <EnTetePilote
        title={e.titre}
        subtitle={`${e.kind === "CONVOCATION" ? "Convocation" : "Sanction"} \u00b7 ${e.statut} \u00b7 ${date} \u00b7 ${brand.schoolName} \u2022 ${academicYear}`}
        backHref="/sanctions"
        backParent="Sanctions & Convocations"
      />'''
edit('src/app/(app)/sanctions/[id]/page.tsx', [(sd_imp_old, sd_imp_new), (sd_old, sd_new)])

# --- annonce detail ---
ad_imp_old = 'import Link from "next/link";\nimport { BoutonRetour } from "@/components/bouton-retour";'
ad_imp_new = 'import { EnTetePilote } from "@/components/en-tete-pilote";'
ad_old = '''      <header className="page-head pl-3 pr-4 pb-2 pt-3 md:px-8">
        <BoutonRetour href="/annonces" />
        <h1 className="page-title mt-2 text-[1.375rem] font-bold leading-tight text-[#16202b] md:text-[1.5rem]">
          {a.title}
        </h1>
        <p className="muted mt-0.5 text-[13px] text-[#5f7083]">
          {ANNONCE_CATEGORY_LABEL[a.category]} \u00b7 {shortDateTime(a.publishedAt)} \u00b7 {brand.schoolName} \u2022 {academicYear}
        </p>
      </header>'''
ad_new = '''      <EnTetePilote
        title={a.title}
        subtitle={`${ANNONCE_CATEGORY_LABEL[a.category]} \u00b7 ${shortDateTime(a.publishedAt)} \u00b7 ${brand.schoolName} \u2022 ${academicYear}`}
        backHref="/annonces"
        backParent="Annonces & avis"
      />'''
edit('src/app/(app)/annonces/[id]/page.tsx', [(ad_imp_old, ad_imp_new), (ad_old, ad_new)])
print('EDITS OK')
