import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { Avatar } from "@/components/avatar";
import { BoutonRetour } from "@/components/bouton-retour";
import { getMoi } from "@/features/doctorant/server/moi";
import { DoctorantAppShell } from "../doctorant-shell";

export const dynamic = "force-dynamic";

type Row = { label: string; value: string; highlight?: boolean };

export default async function DoctorantProfilePage() {
  const student = await requireStudent();
  const [moi, brand] = await Promise.all([getMoi(student), getBrand()]);
  const initials = `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase();
  const fullName = `${student.firstName} ${student.lastName}`;
  const statutLabel = student.enrollmentStatus === "INSCRIT" ? "Inscrit" : student.enrollmentStatus;

  const rows: Row[] = [
    { label: "Nom", value: student.lastName },
    { label: "Prénom", value: student.firstName },
    { label: "Matricule", value: student.studentNumber },
    { label: "Adresse e-mail", value: student.email },
    { label: "Niveau", value: moi.niveau_label },
    { label: "Programme", value: student.program },
    { label: "Faculté", value: moi.faculte },
    { label: "Département", value: moi.departement },
    { label: "Statut d'inscription", value: statutLabel, highlight: statutLabel === "Inscrit" },
  ];

  const subject = `Correction de données – ${student.studentNumber}`;
  const body = [
    `Bonjour,`,
    ``,
    `Je suis ${fullName} (numéro étudiant ${student.studentNumber}).`,
    ``,
    `Donnée à corriger : …`,
    ``,
    `Merci d'avance.`,
  ].join("\n");
  const mailto = `mailto:${brand.contactScolarite.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <DoctorantAppShell student={student}>
      <section className="page bg-white">
        <div className="px-4 pt-2"><BoutonRetour href="/doctorant" /></div>
        {/* En-tête compact, une seule rangée : titre à gauche, avatar à droite */}
        <div
          className="page-head prof-head flex items-center justify-between px-4"
          style={{ gap: 10, paddingTop: 8, paddingBottom: 8 }}
        >
          <div className="min-w-0">
            <h1 className="page-title" style={{ fontSize: 21, lineHeight: "25px" }}>Mon profil</h1>
            <p
              className="text-[12px] leading-snug text-[#4B5563]"
              style={{ marginTop: 2, overflowWrap: "anywhere" }}
            >
              Données de scolarité en lecture seule
            </p>
          </div>
          <Avatar
            photoUrl={student.photoUrl}
            initials={initials}
            name={fullName}
            size={44}
            className="prof-avatar bg-[#1B4F8F] text-white"
            style={{ fontSize: 16 }}
          />
        </div>

        {/* Liste clé/valeur native : seule zone qui défile si l'écran est trop petit */}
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
                    overflowWrap: "anywhere",
                  }}
                >
                  {row.value}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bloc du bas compact, comme côté étudiant et enseignant */}
        <div className="page-foot mt-auto prof-cta-block border-t border-[#D6DDE6] px-4 py-2" style={{ marginTop: "auto", backgroundColor: "#EAF0F7" }}>
          <div className="mx-auto flex w-full max-w-[1200px] flex-col items-center gap-2 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="min-w-0">
              <p className="text-[12px] font-bold leading-[16px] text-[#16202b]">Une donnée est incorrecte ?</p>
              <p className="text-[11px] leading-[15px] text-[#3b4a59]">
                La correction se fait par la scolarité. Le message est pré-rempli avec votre numéro
                étudiant.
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
    </DoctorantAppShell>
  );
}
