import { redirect } from "next/navigation";
import { getCurrentStudent } from "@/lib/session";
import { getCurrentTeacher } from "@/lib/teacher-session";
import { estDoctorant } from "@/features/doctorant/server/moi";
import { getBrand } from "@/lib/brand";
import { BrandProvider } from "@/components/brand-provider";
import { ClavierFocus } from "@/components/clavier-focus";
import "../acces-clavier.css";
import { LoginForm } from "./login-form";
import { LoginErrorBoundary } from "@/components/login-error-boundary";

export const dynamic = "force-dynamic";

export default async function ConnexionPage() {
  // Portail d'entrée unique : chaque session retrouve son espace.
  const teacher = await getCurrentTeacher();
  if (teacher) redirect("/enseignant");
  const student = await getCurrentStudent();
  if (student) {
    if (estDoctorant(student)) redirect("/doctorant");
    redirect("/tableau-de-bord");
  }
  const brand = await getBrand();
  const year = new Date().getFullYear();

  return (
    <BrandProvider brand={brand}>
    <main className="phone login">
      <ClavierFocus />
      <header className="login-brand brand-head px-5 pb-5 pt-6 text-center">
        <div className="login-brand-in">
          <p className="login-app relative z-10 mt-2 text-[1.375rem] font-bold leading-tight tracking-tight">
            {brand.appName}
          </p>
          <p className="login-school relative z-10 text-[1.375rem] font-bold leading-tight tracking-tight">
            {brand.schoolName}
          </p>
          <p className="login-portail relative z-10 mt-1.5 text-[0.9375rem] text-white/90">Portail Académique</p>
          <p className="login-tagline-m relative z-10 text-[0.75rem] text-white/70">
            Accès unifié aux services universitaires
          </p>
          <p className="login-tagline-d relative z-10">{brand.tagline}</p>
        </div>
        <p className="login-fullname">{brand.schoolFullName}</p>
      </header>

      <div className="login-side">
        <section className="login-card flex-1 px-5 pb-2 pt-4">
          <h1 className="login-title text-[1.25rem] font-bold text-[#16202b]">Connexion</h1>
          <p className="login-sub muted mt-0.5">Accédez à votre espace universitaire</p>

          <LoginErrorBoundary>
            <LoginForm />
          </LoginErrorBoundary>
        </section>

        {/* Mention HAPDP et © ensemble, en bas de la colonne (margin-top:auto),
            dans le flux : jamais fixed ni sticky. */}
        <footer className="login-foot page-foot px-5 pb-3 pt-1 text-center">
          <p className="text-[0.6875rem] leading-relaxed text-[#7d8b99]">
            Conformément à la Loi n° 2022-59 relative à la protection des données à caractère personnel (HAPDP), vos informations sont confidentielles et traitées uniquement pour la gestion de votre compte et de vos activités universitaires. Vous disposez d’un droit d’accès et de rectification auprès de l’administration.
            <span className="login-foot-sep" aria-hidden="true"> | </span>
            {brand.schoolName} © {year}
          </p>
        </footer>
      </div>
    </main>
    </BrandProvider>
  );
}
