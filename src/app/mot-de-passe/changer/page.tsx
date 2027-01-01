import { redirect } from "next/navigation";
import { getBrand } from "@/lib/brand";
import { ClavierFocus } from "@/components/clavier-focus";
import "../../acces-clavier.css";
import { lireSessionChangement } from "@/features/mot-de-passe/server/session-changement";
import { FormulaireChangement } from "./formulaire-changement";

export const metadata = { title: "Changement de mot de passe" };

export const dynamic = "force-dynamic";

export default async function ChangerMotDePassePage() {
  // Accessible uniquement avec la session courte de changement (pas de session complète).
  const session = await lireSessionChangement();
  if (!session) redirect("/connexion");
  const brand = await getBrand();
  return (
    <main className="phone auth-simple">
      <ClavierFocus />
      <header className="brand-head px-4 py-3">
        <p className="text-[0.875rem] font-bold">{brand.appName}</p>
        <p className="text-[0.6875rem] text-white/75">{brand.schoolName}</p>
      </header>

      <section className="flex-1 px-5 py-6 auth-simple-body">
        <h1 className="page-title auth-simple-title">Changer votre mot de passe</h1>
        <p className="muted auth-simple-intro mt-1">
          Votre mot de passe est provisoire. Définissez maintenant votre mot de passe personnel
          pour accéder à votre espace.
        </p>

        <div className="card mt-4 px-4 py-4 auth-simple-card">
          <FormulaireChangement />
        </div>
      </section>
    </main>
  );
}
