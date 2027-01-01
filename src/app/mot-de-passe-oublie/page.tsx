import { getBrand } from "@/lib/brand";
import { ClavierFocus } from "@/components/clavier-focus";
import "../acces-clavier.css";
import { FormulaireDemande } from "./formulaire-demande";

export const metadata = { title: "Mot de passe oublié" };

export const dynamic = "force-dynamic";

export default async function MotDePasseOubliePage() {
  const brand = await getBrand();
  return (
    <main className="phone auth-simple">
      <ClavierFocus />
      <header className="brand-head px-4 py-3">
        <p className="text-[0.875rem] font-bold">{brand.appName}</p>
        <p className="text-[0.6875rem] text-white/75">{brand.schoolName}</p>
      </header>

      <section className="flex-1 px-5 py-6 auth-simple-body">
        <h1 className="page-title auth-simple-title">Mot de passe oublié</h1>
        <p className="muted auth-simple-intro mt-1">
          Votre demande est transmise à l&apos;administration, qui vérifie votre identité. Aucun
          mot de passe n&apos;est affiché ni envoyé à une adresse saisie dans ce formulaire.
        </p>

        <div className="card mt-4 px-4 py-4 text-[0.8125rem] text-[#3b4a59] auth-simple-card">
          <FormulaireDemande />
        </div>

        <p className="muted mt-4 text-center text-[0.75rem]">
          Besoin d&apos;aide ? Contact :{" "}
          <a href={`mailto:${brand.contactScolarite.email}`} className="font-semibold text-[var(--brand)]">
            {brand.contactScolarite.email}
          </a>
        </p>
      </section>
    </main>
  );
}
