/**
 * Icône de dossier unique des modules Documents et Supports de cours.
 * Deux états seulement : vide (0 élément) ou rempli (1 élément ou plus).
 * Ratio 156 × 124. Décorative : le nom du dossier reste en texte dans le bouton parent.
 */
export function IconeDossier({
  className = "",
  rempli = false,
}: {
  className?: string;
  rempli?: boolean;
}) {
  const source = rempli ? "/icons/dossier-rempli.svg" : "/icons/dossier-vide.svg";
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none block aspect-[156/124] w-[60px] shrink-0 select-none ${className}`}
    >
      <img src={source} alt="" draggable={false} className="block h-full w-full" />
    </span>
  );
}
