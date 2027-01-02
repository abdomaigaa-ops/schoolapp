/**
 * État de chargement immédiat de l'espace doctorant.
 * Affiché dès le clic pendant que le serveur rend la page suivante.
 * Aucune lecture base : uniquement la coquille et un indicateur discret.
 */
export default function DoctorantLoading() {
  return (
    <div className="phone app-shell teacher-shell doctorant-shell" aria-busy="true">
      <aside id="menu-app" className="app-sidebar brand-head" aria-hidden="true" />
      <header className="topbar brand-head" aria-hidden="true" />
      <main className="app-main">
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
      </main>
    </div>
  );
}
