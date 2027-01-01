/**
 * Pied de page conventionnel de l'espace étudiant, comme l'emploi du temps
 * et le détail d'un support de cours : bande grise pleine largeur, texte
 * centré « U-Connect · Espace étudiant ».
 */
export function StudentFooter({ text }: { text: string }) {
  return (
    <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
      <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">{text}</p>
    </footer>
  );
}
