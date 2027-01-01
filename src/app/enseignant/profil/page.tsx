import { requireTeacher } from "@/lib/teacher-session";
import { getBrand } from "@/lib/brand";
import { getTeacherAffiliation } from "@/lib/teacher-assignments";
import { Avatar } from "@/components/avatar";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { TeacherAppShell } from "../teacher-app-shell";

export const metadata = { title: "Espace enseignant · Profil" };

export const dynamic = "force-dynamic";

const GRADES: Record<string, string> = {
  PROFESSEUR_TITULAIRE: "Professeur titulaire",
  PROFESSEUR_AGREGE: "Professeur agrégé",
  PROFESSEUR: "Professeur",
  MAITRE_DE_CONFERENCES: "Maître de conférences",
  DOCTEUR_MAITRE_DE_CONFERENCES: "Docteur, maître de conférences",
  MAITRE_ASSISTANT: "Maître-assistant",
  DOCTEUR: "Docteur",
  ASSISTANT: "Assistant",
  CHARGE_DE_COURS: "Chargé de cours",
};

/* Valeur affichée tant que la source ne fournit pas la donnée. */
const TIRET = "—";

type Row = { label: string; value: string; highlight?: boolean };

export default async function TeacherProfilePage() {
  const teacher = await requireTeacher();
  const brand = await getBrand();
  const affiliation = await getTeacherAffiliation(
    teacher.id,
    brand.profilEtablissement,
    brand.extra?.structure as never,
  );

  const initials = `${teacher.firstName.charAt(0)}${teacher.lastName.charAt(0)}`.toUpperCase();
  const fullName = `${teacher.firstName} ${teacher.lastName}`;

  const gradeCode = (teacher.gradeCode ?? "").trim().toUpperCase();
  const grade = GRADES[gradeCode] ?? TIRET;

  // Rattachement : uniquement les affiliations reçues du central. Sans
  // donnée, les lignes Faculté et Département(s) ne sont pas affichées.
  const faculteAffichee = affiliation.faculte?.trim() || null;
  const departements = affiliation.departements.length
    ? affiliation.departements.join(" · ")
    : affiliation.departement;

  const rows: Row[] = [
    { label: "Nom", value: teacher.lastName },
    { label: "Prénom", value: teacher.firstName },
    { label: "Matricule professionnel", value: teacher.teacherNumber },
    { label: "Adresse professionnelle", value: teacher.email?.trim() || TIRET },
    { label: "Grade", value: grade },
    { label: "Statut professionnel", value: TIRET },
    ...(faculteAffichee ? [{ label: "Faculté", value: faculteAffichee }] : []),
    ...(departements?.trim() ? [{ label: "Département(s)", value: departements.trim() }] : []),
    { label: "Responsabilités administratives", value: TIRET },
  ];

  const subject = `Correction de données – ${teacher.teacherNumber}`;
  const body = [
    `Bonjour,`,
    ``,
    `Je suis ${fullName} (matricule professionnel ${teacher.teacherNumber}).`,
    ``,
    `Donnée à corriger : …`,
    ``,
    `Merci d'avance.`,
  ].join("\n");
  const mailto = `mailto:${brand.contactScolarite.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <TeacherAppShell teacher={teacher}>
      <section className="page bg-white">
        {/* En-tête compact, une seule rangée : titre à gauche, avatar à droite */}
        <EnTetePilote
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

        {/* Tableau clé/valeur : seule zone qui défile si l'écran est trop petit */}
        <div
          className="page-scroll border-y border-[var(--border)]"
          style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "none" }}
        >
          <ul>
            {rows.map((row, idx) => (
              <li
                key={row.label}
                className="prof-row flex min-h-[44px] items-center justify-between gap-4 px-4"
                style={{
                  backgroundColor: idx % 2 === 1 ? "#FAF8F3" : "#FFFFFF",
                  paddingTop: 6,
                  paddingBottom: 6,
                }}
              >
                <span className="shrink-0 text-[13px] text-[#4B5563]">{row.label} :</span>
                <span
                  className="text-right text-[14px] leading-snug"
                  style={{
                    fontWeight: row.highlight ? 700 : 500,
                    color: row.highlight ? "#166534" : "#16202b",
                  }}
                >
                  {row.label === "Adresse professionnelle" && row.value.includes("@") ? (
                    <>
                      {row.value.split("@")[0]}@<wbr />
                      {row.value.split("@").slice(1).join("@")}
                    </>
                  ) : (
                    row.value
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bloc du bas compact : signalement d'une erreur, comme chez l'étudiant */}
        <div className="page-foot prof-cta-block border-t border-[#D6DDE6] px-4 py-2" style={{ backgroundColor: "#EAF0F7" }}>
          <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-2 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="min-w-0">
              <p className="text-[12px] font-bold leading-[16px] text-[#16202b]">Une donnée est incorrecte ?</p>
              <p className="text-[11px] leading-[15px] text-[#3b4a59]">
                Signalez-la : elle sera corrigée par l&apos;administration compétente.
              </p>
            </div>
            <a
              href={mailto}
              className="prof-mail inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#1B4F8F] bg-white px-2.5 text-[12px] font-semibold text-[#1B4F8F] hover:bg-[#f5f8fc]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5.5" width="18" height="13" rx="2" />
                <path d="M3.6 7 12 12.8 20.4 7" />
              </svg>
              Écrire à la scolarité
            </a>
          </div>
        </div>
      </section>
    </TeacherAppShell>
  );
}
