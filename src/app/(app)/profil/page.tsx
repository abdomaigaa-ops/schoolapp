import { requireStudent } from "@/lib/session";
import { getBrand } from "@/lib/brand";
import { Avatar } from "@/components/avatar";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { vocabulaire } from "@/lib/vocabulaire";
import { structureEtudiant } from "@/lib/structure";

export const metadata = { title: "Espace étudiant · Profil" };

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const student = await requireStudent();
  const brand = await getBrand();
  const initials = `${student.firstName.charAt(0)}${student.lastName.charAt(0)}`.toUpperCase();
  const fullName = `${student.firstName} ${student.lastName}`;
  const statutLabel = student.enrollmentStatus === "INSCRIT" ? "Inscrit" : student.enrollmentStatus;

  const voc = vocabulaire(brand.profilEtablissement);
  const structure = structureEtudiant(
    { program: student.program, level: student.level },
    brand.profilEtablissement,
    brand.extra?.structure as never,
  );
  const rows = voc.profilLignes({
    nom: student.lastName,
    prenom: student.firstName,
    matricule: student.studentNumber,
    courriel: student.email,
    faculteNom: brand.profilEtablissement === "UNIVERSITE_LMD" ? structure.faculte.nom || brand.schoolName : brand.schoolName,
    niveauLibelle: structure.niveau.libelle,
    parcoursLibelle: structure.parcours.libelle,
    programme: student.program,
    niveau: student.level,
    groupe: student.group,
    statutInscription: statutLabel,
    anneeEntree: student.startYear,
  });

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
    <div className="page bg-white">
      <EnTetePilote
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
      />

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

      {/* Bloc du bas compact, comme côté enseignant */}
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
    </div>
  );
}
