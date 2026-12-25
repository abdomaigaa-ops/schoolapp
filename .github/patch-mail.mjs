import fs from 'fs';
import { execSync } from 'child_process';

const p = 'src/features/encadrement/components/mail-composer.tsx';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) throw new Error('NOT FOUND: ' + a.slice(0, 80));
  s = s.replace(a, b);
};

rep(`  const bodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);`,
`  const bodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const brouillonIdRef = useRef<string | null>(initialBrouillonId);
  const savePromiseRef = useRef<Promise<boolean> | null>(null);
  const envoiEnCoursRef = useRef(false);`);

rep(`  function markDirty() {
    dirtyRef.current = true;
  }`,
`  function markDirty() {
    dirtyRef.current = true;
  }

  function majBrouillonId(id: string | null) {
    brouillonIdRef.current = id;
  }`);

rep(`  async function saveBrouillon(): Promise<boolean> {
    if (estVide()) {`,
`  async function saveBrouillon(): Promise<boolean> {
    if (envoiEnCoursRef.current) return true;
    const p = sauvegarderBrouillon();
    savePromiseRef.current = p;
    try {
      return await p;
    } finally {
      if (savePromiseRef.current === p) savePromiseRef.current = null;
    }
  }

  async function sauvegarderBrouillon(): Promise<boolean> {
    if (estVide()) {`);

rep(`      if (!brouillonId || !dirtyRef.current) return true;
      setSaveState("saving");
      try {
        const res = await api.supprimerBrouillon(brouillonId);
        if (!res.ok) throw new Error(res.message);
        setBrouillonId(null);`,
`      const idExistant = brouillonIdRef.current;
      if (!idExistant || !dirtyRef.current) return true;
      setSaveState("saving");
      try {
        const res = await api.supprimerBrouillon(idExistant);
        if (!res.ok) throw new Error(res.message);
        majBrouillonId(null);`);

rep(`      let id = brouillonId;
      if (!id) {
        id = uid();
        setBrouillonId(id);
      }`,
`      let id = brouillonIdRef.current;
      if (!id) {
        id = uid();
        majBrouillonId(id);
      }`);

rep(`  async function fermer() {
    if (!estVide()) {
      await saveBrouillon();
    } else if (brouillonId && dirtyRef.current) {
      await saveBrouillon();
    }`,
`  async function fermer() {
    if (!estVide()) {
      await saveBrouillon();
    } else if (brouillonIdRef.current && dirtyRef.current) {
      await saveBrouillon();
    }`);

rep(`  async function supprimerBrouillon() {
    if (brouillonId) {
      try {
        await api.supprimerBrouillon(brouillonId);
      } catch {
        /* ignore */
      }
    }`,
`  async function supprimerBrouillon() {
    const id = brouillonIdRef.current;
    if (id) {
      try {
        await api.supprimerBrouillon(id);
      } catch {
        /* ignore */
      }
    }`);

rep(`  async function envoyer(programme?: string) {`,
`  /** Apres un envoi reussi : plus aucun brouillon ne doit rester ni etre recree. */
  async function terminerBrouillonApresEnvoi() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    dirtyRef.current = false;
    const id = brouillonIdRef.current;
    if (!id) return;
    try {
      await api.supprimerBrouillon(id);
    } catch {
      /* ignore */
    }
    majBrouillonId(null);
    setSavedAt(null);
    setSaveState("idle");
  }

  async function envoyer(programme?: string) {`);

rep(`    setSending(true);
    try {
      const ids = pieces.filter((p) => p.id).map((p) => p.id as string);`,
`    setSending(true);
    envoiEnCoursRef.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (savePromiseRef.current) {
      try {
        await savePromiseRef.current;
      } catch {
        /* ignore */
      }
    }
    try {
      const ids = pieces.filter((p) => p.id).map((p) => p.id as string);`);

rep(`        if (!r.ok) throw new Error(r.message);
        if (brouillonId) {
          try {
            await api.supprimerBrouillon(brouillonId);
          } catch {
            /* ignore */
          }
        }
        setProgramOpen(false);`,
`        if (!r.ok) throw new Error(r.message);
        await terminerBrouillonApresEnvoi();
        setProgramOpen(false);`);

rep(`      if (!res.ok) throw new Error(res.message);
      if (brouillonId) {
        try {
          await api.supprimerBrouillon(brouillonId);
        } catch {
          /* ignore */
        }
      }
      try {
        sessionStorage.setItem(`,
`      if (!res.ok) throw new Error(res.message);
      await terminerBrouillonApresEnvoi();
      try {
        sessionStorage.setItem(`);

rep(`    } catch (e) {
      const message = e instanceof Error ? e.message : "Envoi impossible.";
      if (programme) setProgramError(message);
      else setSendError(message);
    } finally {
      setSending(false);
    }`,
`    } catch (e) {
      envoiEnCoursRef.current = false;
      const message = e instanceof Error ? e.message : "Envoi impossible.";
      if (programme) setProgramError(message);
      else setSendError(message);
    } finally {
      setSending(false);
    }`);

s = s.replace("  const [brouillonId, setBrouillonId] = useState<string | null>(initialBrouillonId);\n", "");
fs.writeFileSync(p, s);

const c = 'src/app/notes-cellules.css';
let css = fs.readFileSync(c, 'utf8');
css = css.replace(`  /* Un peu plus de place au code (MAT3012, PHY3011). */\n  .page .notes-table.teacher-notes col:nth-child(1) { width: 16% !important; }\n  .page .notes-table.teacher-notes col:nth-child(3) { width: 28% !important; }`, ``);
const add = `
/* Liste des evaluations (enseignant et doctorant) : le code de matiere
   reste sur une seule ligne dans sa cellule, sans retour ni debordement. */
@media (max-width: 767.98px) {
  .page .notes-table.teacher-notes col:nth-child(1) { width: 19% !important; }
  .page .notes-table.teacher-notes col:nth-child(3) { width: 25% !important; }
  .page .notes-table.teacher-notes td:nth-child(1),
  .page .notes-table.teacher-notes thead th:nth-child(1) {
    white-space: nowrap;
    overflow-wrap: normal;
    word-break: keep-all;
  }
}

/* Mes affectations (doctorant) : le code de matiere reste sur une ligne. */
@media (max-width: 767px) {
  .aff-table col:nth-child(1) { width: 20% !important; }
  .aff-table col:nth-child(2) { width: 30% !important; }
}
`;
css = css.trimEnd() + "\n" + add;
fs.writeFileSync(c, css);

const h1 = execSync('git hash-object src/features/encadrement/components/mail-composer.tsx').toString().trim();
const h2 = execSync('git hash-object src/app/notes-cellules.css').toString().trim();
if (!h1 || !h2) throw new Error('hash failed');
console.log('mail-composer blob', h1);
console.log('notes-cellules blob', h2);
