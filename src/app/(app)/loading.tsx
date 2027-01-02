/**
 * État de chargement immédiat de l'espace étudiant.
 * La coquille (barre du haut, tiroir) est portée par (app)/layout.tsx et reste
 * affichée : seul le contenu montre cet indicateur pendant le rendu serveur.
 */
export default function StudentLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-[#4b5563]"
    >
      <span className="block h-1.5 w-32 overflow-hidden rounded-full bg-[#dde1e8]" aria-hidden="true">
        <span className="block h-full w-1/2 animate-pulse rounded-full bg-[#1B4B89]" />
      </span>
      <span className="text-sm font-semibold">Chargement…</span>
    </div>
  );
}
