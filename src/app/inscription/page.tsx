import Link from "next/link";
import { getBrand } from "@/lib/brand";
import { vocabulaire } from "@/lib/vocabulaire";

export const metadata = { title: "Inscription" };

export const dynamic = "force-dynamic";

export default async function InscriptionPage() {
  const brand = await getBrand();
  return (
    <main className="phone auth-simple">
      <header className="brand-head px-4 py-3">
        <p className="text-[0.875rem] font-bold">{brand.appName}</p>
        <p className="text-[0.6875rem] text-white/75">{brand.schoolName}</p>
      </header>

      <section className="flex-1 px-5 py-6 auth-simple-body">
        <h1 className="page-title auth-simple-title">Créer un compte étudiant</h1>
        <p className="muted mt-1">
          Le compte est créé par la scolarité à partir de votre inscription administrative.
        </p>

        <div className="card mt-4 space-y-3 px-4 py-4 text-[0.8125rem] text-[#3b4a59] auth-simple-card">
          <p>1. Présentez-vous au service des inscriptions avec votre carte d'étudiant.</p>
          <p>2. La scolarité active votre compte et vous remet vos identifiants.</p>
          <p>3. Connectez-vous avec votre {vocabulaire(brand.profilEtablissement).identifiantLabel.toLowerCase()}.</p>
        </div>

        <Link
          href="/connexion"
          className="btn-primary mt-4 flex items-center justify-center no-underline auth-simple-btn"
        >
          Retour à la connexion
        </Link>
      </section>
    </main>
  );
}
