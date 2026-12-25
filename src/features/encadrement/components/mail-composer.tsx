"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  IconClose,
  IconPaperclip,
  IconSend,
  IconMore,
  IconMinimize,
  IconMaximize,
  IconTrash,
  IconLink,
  IconImage,
  IconPieceJointe,
  IconChevronDown,
  IconBack,
  IconAlignLeft,
  IconAlignCenter,
  IconAlignRight,
  IconAlignJustify,
} from "./icons";
import { api } from "../api/client";
import type { MailComposeView, MailDirectoryResponse, MailParticipant } from "../domain/mail";
import { PALETTE_COULEURS_TEXTE, estBrouillonVide } from "../domain/mail";
import { echapperHtml, retirerImagesJointes, sanitizeHtml } from "../domain/sanitize";
import { formatTaille } from "../domain/types";

type PendingPiece = {
  localId: string;
  nom: string;
  taille: number;
  progression: number;
  erreur: string | null;
  id: string | null;
};

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function formatHeure(d: Date): string {
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function tailleFr(taille: number): string {
  return formatTaille(taille).replace(".", ",");
}

export function MailComposer({
  initial,
  directory,
  brouillonId: initialBrouillonId,
  retour,
  retourLabel,
}: {
  initial: MailComposeView;
  directory: MailDirectoryResponse;
  brouillonId: string | null;
  retour: string;
  retourLabel: string;
}) {
  const router = useRouter();
  const [de] = useState(initial.de);
  const [a, setA] = useState<MailParticipant[]>(initial.a);
  const [cc, setCc] = useState<MailParticipant[]>(initial.cc);
  const [cci, setCci] = useState<MailParticipant[]>(initial.cci);
  const [showCc, setShowCc] = useState(initial.cc.length > 0 || initial.cci.length > 0);
  const [objet, setObjet] = useState(initial.objet);
  const [corps, setCorps] = useState(initial.corps_html);
  const [pieces, setPieces] = useState<PendingPiece[]>(
    initial.pieces_jointes.map((p) => ({
      localId: p.id,
      nom: p.nom,
      taille: p.taille,
      progression: 100,
      erreur: null,
      id: p.id,
    })),
  );
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [formatVisible, setFormatVisible] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [menuPlus, setMenuPlus] = useState(false);
  const [programOpen, setProgramOpen] = useState(false);
  const [programmeLe, setProgrammeLe] = useState("");
  const [programError, setProgramError] = useState<string | null>(null);
  const [showColors, setShowColors] = useState(false);
  const [colorPos, setColorPos] = useState<{ left: number; bottom: number } | null>(null);
  const [align, setAlign] = useState<"left" | "center" | "right" | "justify">("left");
  const [queryA, setQueryA] = useState("");
  const [queryCc, setQueryCc] = useState("");
  const [queryCci, setQueryCci] = useState("");
  const [activeField, setActiveField] = useState<"a" | "cc" | "cci" | null>(null);
  const [errorsA, setErrorsA] = useState<string | null>(null);
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [underline, setUnderline] = useState(false);
  const [collage, setCollage] = useState<{
    html: string;
    texte: string;
    left: number;
    top: number;
  } | null>(null);

  const bodyRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyRef = useRef(false);
  const brouillonIdRef = useRef<string | null>(initialBrouillonId);
  const savePromiseRef = useRef<Promise<boolean> | null>(null);
  const envoiEnCoursRef = useRef(false);
  const idemKeyRef = useRef<string>(uid());
  const initialSetRef = useRef(false);
  const savedRangeRef = useRef<Range | null>(null);
  const collageRef = useRef<HTMLDivElement>(null);
  const collageRangeRef = useRef<Range | null>(null);

  useEffect(() => {
    if (!collage) return;
    function surClic(e: MouseEvent) {
      if (collageRef.current && e.target instanceof Node && collageRef.current.contains(e.target)) return;
      setCollage(null);
    }
    function surTouche(e: KeyboardEvent) {
      if (e.key === "Escape") setCollage(null);
    }
    window.addEventListener("mousedown", surClic);
    window.addEventListener("keydown", surTouche);
    return () => {
      window.removeEventListener("mousedown", surClic);
      window.removeEventListener("keydown", surTouche);
    };
  }, [collage]);

  useEffect(() => {
    if (bodyRef.current && !initialSetRef.current) {
      const ids = initial.pieces_jointes.map((p) => p.id);
      bodyRef.current.innerHTML = retirerImagesJointes(sanitizeHtml(initial.corps_html), ids);
      initialSetRef.current = true;
    }
  }, [initial.corps_html, initial.pieces_jointes]);

  useEffect(() => {
    if (!dirtyRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveBrouillon();
    }, 5000);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, cc, cci, objet, corps, pieces]);

  function markDirty() {
    dirtyRef.current = true;
  }

  function majBrouillonId(id: string | null) {
    brouillonIdRef.current = id;
  }

  function contenuPourVide() {
    const html = bodyRef.current?.innerHTML ?? corps;
    const ids = pieces.filter((p) => p.id).map((p) => p.id as string);
    return {
      a,
      cc,
      cci,
      objet,
      corps_html: retirerImagesJointes(sanitizeHtml(html), ids),
      pieces_jointes: ids,
    };
  }

  function estVide(): boolean {
    return estBrouillonVide(contenuPourVide());
  }

  async function saveBrouillon(): Promise<boolean> {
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
    if (estVide()) {
      // Ne jamais créer de brouillon vide ; s'il en existe un, le supprimer.
      const idExistant = brouillonIdRef.current;
      if (!idExistant || !dirtyRef.current) return true;
      setSaveState("saving");
      try {
        const res = await api.supprimerBrouillon(idExistant);
        if (!res.ok) throw new Error(res.message);
        majBrouillonId(null);
        setSavedAt(null);
        setSaveState("idle");
        dirtyRef.current = false;
        return true;
      } catch {
        setSaveState("error");
        return false;
      }
    }
    setSaveState("saving");
    try {
      const html = bodyRef.current?.innerHTML ?? corps;
      const ids = pieces.filter((p) => p.id).map((p) => p.id as string);
      const clean = retirerImagesJointes(sanitizeHtml(html), ids);
      const payload = {
        mode: initial.mode,
        fil_id: initial.fil_id,
        a: a.map((p) => ({ id: p.id, nom: p.nom, initiales: p.initiales, role: p.role })),
        cc: cc.map((p) => ({ id: p.id, nom: p.nom, initiales: p.initiales, role: p.role })),
        cci: cci.map((p) => ({ id: p.id, nom: p.nom, initiales: p.initiales, role: p.role })),
        objet,
        corps_html: clean,
        pieces_jointes: ids,
      };
      let id = brouillonIdRef.current;
      if (!id) {
        id = uid();
        majBrouillonId(id);
      }
      const res = await api.enregistrerBrouillon(id, payload);
      if (!res.ok) throw new Error(res.message);
      setSavedAt(formatHeure(new Date()));
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      return false;
    }
  }

  async function fermer() {
    if (!estVide()) {
      await saveBrouillon();
    } else if (brouillonIdRef.current && dirtyRef.current) {
      await saveBrouillon();
    }
    window.dispatchEvent(new Event("schoolapp:mail-refresh"));
    router.push(retour);
  }

  async function supprimerBrouillon() {
    const id = brouillonIdRef.current;
    if (id) {
      try {
        await api.supprimerBrouillon(id);
      } catch {
        /* ignore */
      }
    }
    window.dispatchEvent(new Event("schoolapp:mail-refresh"));
    router.push(retour);
  }

  /** Apres un envoi reussi : plus aucun brouillon ne doit rester ni etre recree. */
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

  async function envoyer(programme?: string) {
    setSendError(null);
    setProgramError(null);
    if (initial.mode !== "repondre" && initial.mode !== "repondre_a_tous" && a.length === 0) {
      setErrorsA("Ajoutez au moins un destinataire.");
      return;
    }
    if (pieces.some((p) => !p.id && !p.erreur)) {
      setSendError("Attendez la fin de l'envoi des pièces jointes.");
      return;
    }
    if (objet.trim() === "" && !programme) {
      const ok = window.confirm("Envoyer sans objet ?");
      if (!ok) return;
    }
    setSending(true);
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
      const ids = pieces.filter((p) => p.id).map((p) => p.id as string);
      const html = retirerImagesJointes(sanitizeHtml(bodyRef.current?.innerHTML ?? ""), ids);
      if (programme) {
        const r = await api.programmerEnvoi({
          mode: initial.mode,
          a: a.map((p) => p.id),
          cc: cc.map((p) => p.id),
          cci: cci.map((p) => p.id),
          objet,
          corps_html: html,
          pieces_jointes: ids,
          envoyer_le: programme,
          fil_id: initial.fil_id,
        });
        if (!r.ok) throw new Error(r.message);
        await terminerBrouillonApresEnvoi();
        setProgramOpen(false);
        window.dispatchEvent(new Event("schoolapp:mail-refresh"));
        router.push(retour);
        return;
      }
      let res;
      if (initial.mode === "repondre" || initial.mode === "repondre_a_tous") {
        if (!initial.fil_id) throw new Error("Fil manquant.");
        res = await api.repondreFil(
          initial.fil_id,
          {
            mode: initial.mode,
            a: a.map((p) => p.id),
            cc: cc.map((p) => p.id),
            cci: cci.map((p) => p.id),
            objet,
            corps_html: html,
            pieces_jointes: ids,
          },
          idemKeyRef.current,
        );
      } else {
        res = await api.envoyerMail(
          {
            mode: initial.mode,
            a: a.map((p) => p.id),
            cc: cc.map((p) => p.id),
            cci: cci.map((p) => p.id),
            objet,
            corps_html: html,
            pieces_jointes: ids,
          },
          idemKeyRef.current,
        );
      }
      if (!res.ok) throw new Error(res.message);
      await terminerBrouillonApresEnvoi();
      try {
        sessionStorage.setItem(
          "uconnect:mail-toast",
          JSON.stringify({ filId: res.data.id, texte: "Message envoyé" }),
        );
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new Event("schoolapp:mail-refresh"));
      router.push(retour);
    } catch (e) {
      envoiEnCoursRef.current = false;
      const message = e instanceof Error ? e.message : "Envoi impossible.";
      if (programme) setProgramError(message);
      else setSendError(message);
    } finally {
      setSending(false);
    }
  }

  async function televerser(file: File): Promise<string | null> {
    const localId = uid();
    setPieces((prev) => [
      ...prev,
      { localId, nom: file.name, taille: file.size, progression: 0, erreur: null, id: null },
    ]);
    try {
      const res = await api.televerserFichier(file, (pct) => {
        setPieces((prev) => prev.map((x) => (x.localId === localId ? { ...x, progression: pct } : x)));
      });
      if (!res.ok) throw new Error(res.message);
      setPieces((prev) =>
        prev.map((x) => (x.localId === localId ? { ...x, progression: 100, id: res.data.id } : x)),
      );
      markDirty();
      return res.data.id;
    } catch (e) {
      setPieces((prev) =>
        prev.map((x) =>
          x.localId === localId ? { ...x, erreur: e instanceof Error ? e.message : "Échec" } : x,
        ),
      );
      return null;
    }
  }

  function surColler(e: React.ClipboardEvent<HTMLDivElement>) {
    const data = e.clipboardData;
    if (!data) return;
    const htmlBrut = data.getData("text/html");
    const texte = data.getData("text/plain");
    if (!htmlBrut || !htmlBrut.trim()) return;
    e.preventDefault();
    const propre = sanitizeHtml(htmlBrut);
    const contenu = propre.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
    if (!contenu) return;
    const sel = window.getSelection();
    let rect: DOMRect | null = null;
    if (sel && sel.rangeCount > 0) {
      const r = sel.getRangeAt(0);
      if (bodyRef.current && bodyRef.current.contains(r.commonAncestorContainer)) {
        collageRangeRef.current = r.cloneRange();
      }
      rect = r.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) rect = null;
    }
    const aMiseEnForme = /<(strong|b|em|i|u|s|h[1-6]|ul|ol|li|table|blockquote|a|span|pre|code|hr)\b|style\s*=/i.test(propre);
    if (!aMiseEnForme || !texte.trim()) {
      // Contenu sans mise en forme utile : insertion directe en texte.
      insererContenu(modeCollage(texte || contenu, "brut"));
      return;
    }
    if (!rect && bodyRef.current) rect = bodyRef.current.getBoundingClientRect();
    const largeur = 264;
    const hauteur = 96;
    const left = rect ? Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - largeur - 8)) : 16;
    let top = rect ? rect.bottom + 8 : 16;
    if (rect && top + hauteur > window.innerHeight - 8) top = Math.max(8, rect.top - hauteur - 8);
    setCollage({ html: propre, texte, left, top });
  }

  function modeCollage(texte: string, mode: "forme" | "brut", html = ""): string {
    if (mode === "forme") return html;
    return echapperHtml(texte).replace(/\r\n|\r|\n/g, "<br>");
  }

  function insererContenu(contenu: string) {
    const el = bodyRef.current;
    if (!el) return;
    el.focus();
    const r = collageRangeRef.current;
    if (r && el.contains(r.commonAncestorContainer)) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
    } else {
      const sel = window.getSelection();
      const actuelle = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
      if (!actuelle || !el.contains(actuelle.commonAncestorContainer)) {
        const fin = document.createRange();
        fin.selectNodeContents(el);
        fin.collapse(false);
        sel?.removeAllRanges();
        sel?.addRange(fin);
      }
    }
    document.execCommand("insertHTML", false, contenu);
    collageRangeRef.current = null;
    markDirty();
    setCorps(el.innerHTML);
    refreshFormatState();
  }

  function appliquerCollage(mode: "forme" | "brut") {
    const choix = collage;
    if (!choix) return;
    setCollage(null);
    insererContenu(modeCollage(choix.texte, mode, choix.html));
  }

  function exec(cmd: string, value?: string) {
    const el = bodyRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(cmd, false, value);
    markDirty();
    setCorps(el.innerHTML);
    refreshFormatState();
  }

  function refreshFormatState() {
    try {
      setBold(document.queryCommandState("bold"));
      setItalic(document.queryCommandState("italic"));
      setUnderline(document.queryCommandState("underline"));
      if (document.queryCommandState("justifyCenter")) setAlign("center");
      else if (document.queryCommandState("justifyRight")) setAlign("right");
      else if (document.queryCommandState("justifyFull")) setAlign("justify");
      else setAlign("left");
    } catch {
      /* ignore */
    }
  }

  function fermerCouleurs() {
    setShowColors(false);
    setColorPos(null);
  }

  function memoriserSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const r = sel.getRangeAt(0);
    if (bodyRef.current && bodyRef.current.contains(r.commonAncestorContainer)) {
      savedRangeRef.current = r.cloneRange();
    }
  }

  function restaurerSelection() {
    const el = bodyRef.current;
    if (!el) return;
    el.focus();
    const r = savedRangeRef.current;
    if (!r) return;
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(r);
  }

  function appliquerCouleur(valeur: string) {
    const el = bodyRef.current;
    if (!el) return;
    restaurerSelection();
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {
      /* ignore */
    }
    document.execCommand("foreColor", false, valeur);
    try {
      document.execCommand("styleWithCSS", false, "false");
    } catch {
      /* ignore */
    }
    markDirty();
    setCorps(el.innerHTML);
    refreshFormatState();
  }

  function ouvrirCouleurs(e: ReactMouseEvent<HTMLButtonElement>) {
    if (showColors) {
      fermerCouleurs();
      return;
    }
    memoriserSelection();
    const r = e.currentTarget.getBoundingClientRect();
    setColorPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - 303)),
      bottom: window.innerHeight - r.top + 8,
    });
    setShowColors(true);
  }

  function ajouterParticipant(p: MailParticipant, target: "a" | "cc" | "cci") {
    const setter = target === "a" ? setA : target === "cc" ? setCc : setCci;
    setter((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, p]));
    if (target === "a") setQueryA("");
    if (target === "cc") setQueryCc("");
    if (target === "cci") setQueryCci("");
    setActiveField(null);
    if (target === "a") setErrorsA(null);
    markDirty();
  }

  function retirerParticipant(id: string, target: "a" | "cc" | "cci") {
    const setter = target === "a" ? setA : target === "cc" ? setCc : setCci;
    setter((prev) => prev.filter((x) => x.id !== id));
    markDirty();
  }

  function filtreDirectory(q: string, exclude: Set<string>): MailDirectoryResponse["interlocuteurs"] {
    const needle = q.trim().toLowerCase();
    return directory.interlocuteurs
      .filter((p) => !exclude.has(p.id))
      .filter((p) => {
        if (!needle) return true;
        return p.nom.toLowerCase().includes(needle) || p.sous_titre.toLowerCase().includes(needle);
      })
      .slice(0, 8);
  }

  function versParticipant(p: MailDirectoryResponse["interlocuteurs"][number]): MailParticipant {
    return {
      id: p.id,
      nom: p.nom,
      initiales: p.initiales,
      role: p.type === "administration" ? "administration" : p.type === "enseignant" ? "enseignant" : "encadre",
    };
  }

  const titre =
    initial.mode === "repondre"
      ? "Répondre"
      : initial.mode === "repondre_a_tous"
        ? "Répondre à tous"
        : initial.mode === "transferer"
          ? "Transférer"
          : "Nouveau message";

  const excludeA = new Set(a.map((p) => p.id));
  const excludeCc = new Set([...a.map((p) => p.id), ...cc.map((p) => p.id)]);
  const excludeCci = new Set([...a.map((p) => p.id), ...cc.map((p) => p.id), ...cci.map((p) => p.id)]);
  const suggestionsA = activeField === "a" ? filtreDirectory(queryA, excludeA) : [];
  const suggestionsCc = activeField === "cc" ? filtreDirectory(queryCc, excludeCc) : [];
  const suggestionsCci = activeField === "cci" ? filtreDirectory(queryCci, excludeCci) : [];

  const corpsVide =
    !corps ||
    corps === "<br>" ||
    corps === "<div><br></div>" ||
    corps.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim() === "";

  function champPills(
    label: string,
    liste: MailParticipant[],
    query: string,
    setQuery: (v: string) => void,
    target: "a" | "cc" | "cci",
    exclude: Set<string>,
    suggestions: MailDirectoryResponse["interlocuteurs"],
  ) {
    return (
      <div className="mailComposeRow">
        <span className="mailComposeRowLabel">{label}</span>
        <div className="mailComposeToContent">
          <div className="mailPillInput" role="group" aria-label={`${label} : destinataires`}>
            {liste.map((p) => (
              <span key={p.id} className="mailPill">
                <span>{p.nom}</span>
                <button
                  type="button"
                  className="mailPillRemove"
                  aria-label={`Retirer ${p.nom}`}
                  onClick={() => retirerParticipant(p.id, target)}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              className="mailPillField"
              type="text"
              aria-label={
                target === "a"
                  ? "Ajouter un destinataire"
                  : target === "cc"
                    ? "Ajouter un destinataire en copie"
                    : "Ajouter un destinataire en copie cachée"
              }
              placeholder={liste.length === 0 && target === "a" ? "Nom ou service…" : ""}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveField(target);
              }}
              onFocus={() => setActiveField(target)}
              onBlur={() => {
                setTimeout(() => setActiveField((f) => (f === target ? null : f)), 120);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setActiveField(null);
                if (e.key === "Enter") {
                  const list = filtreDirectory(query, exclude);
                  if (list.length > 0) {
                    e.preventDefault();
                    ajouterParticipant(versParticipant(list[0]), target);
                  }
                }
              }}
            />
          </div>
          {target === "a" ? (
            <button
              type="button"
              className="mailCcToggle"
              aria-expanded={showCc}
              onClick={() => setShowCc((v) => !v)}
            >
              <span>Cc Cci</span>
              <IconChevronDown size={13} />
            </button>
          ) : null}
        </div>
        {suggestions.length > 0 ? (
          <ul className="mailSuggest" role="listbox" aria-label={`Suggestions pour ${label}`}>
            {suggestions.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="mailSuggestItem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => ajouterParticipant(versParticipant(p), target)}
                >
                  <span className="mailSuggestName">{p.nom}</span>
                  <span className="mailSuggestSub">{p.sous_titre}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {target === "a" && errorsA ? (
          <p className="mailFieldError" role="alert">
            {errorsA}
          </p>
        ) : null}
      </div>
    );
  }

  function renderMenuPlus(mobile = false) {
    return (
      <div className={`mailMenu mailMenuUp mailMenuRight ${mobile ? "mailMenuMobile" : ""}`} role="menu">
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            memoriserSelection();
            setColorPos({
              left: Math.max(8, Math.min(window.innerWidth / 2 - 150, window.innerWidth - 303)),
              bottom: 72,
            });
            setShowColors(true);
          }}
        >
          Couleur du texte
        </button>
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            exec("justifyLeft");
          }}
        >
          Aligner à gauche
        </button>
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            exec("justifyCenter");
          }}
        >
          Centrer
        </button>
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            exec("justifyRight");
          }}
        >
          Aligner à droite
        </button>
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            exec("insertOrderedList");
          }}
        >
          Liste numérotée
        </button>
        <span className="mailMenuSep" aria-hidden="true" />
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            fileInputRef.current?.click();
          }}
        >
          Joindre un fichier
        </button>
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            fileInputRef.current?.click();
          }}
        >
          Insérer une photo
        </button>
        <button
          type="button"
          className="mailMenuItem"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            setProgramOpen(true);
          }}
        >
          Programmer l&apos;envoi
        </button>
        <button
          type="button"
          className="mailMenuItem mailMenuDanger"
          role="menuitem"
          onClick={() => {
            setMenuPlus(false);
            void supprimerBrouillon();
          }}
        >
          Supprimer le brouillon
        </button>
      </div>
    );
  }

  return (
    <div className="mailComposeApp">
      <h1 className="mailSrOnly">{titre}</h1>

      <div className="mailComposeMobileBar brand-head mailMobileOnly">
        <button type="button" className="mailBarBtn" aria-label="Fermer" onClick={() => void fermer()}>
          <IconBack size={20} />
        </button>
        <span className="mailBarSpacer" />
        <span className="mailComposeMobileTitle">{titre}</span>
        <span className="mailBarSpacer" />
      </div>

      <div className="mailComposeHead mailDesktopOnly">
        <div className="mailComposeHeadLeft">
          <Link href={retour} className="mailBackLink">
            <IconBack size={16} />
            <span>{retourLabel}</span>
          </Link>
          <strong className="mailComposeTitle">{titre}</strong>
        </div>
        <div className="mailComposeHeadRight">
          <span className="mailSaveState" aria-live="polite">
            {saveState === "saving" ? "Enregistrement…" : null}
            {saveState === "saved" && savedAt ? `Brouillon enregistré à ${savedAt}` : null}
            {saveState === "error" ? (
              <>
                Brouillon non enregistré —{" "}
                <button type="button" className="mailInlineBtn" onClick={() => void saveBrouillon()}>
                  Réessayer
                </button>
              </>
            ) : null}
          </span>
          <button type="button" className="mailIconBtn" aria-label="Fermer" title="Fermer" onClick={() => void fermer()}>
            <IconClose size={20} />
          </button>
        </div>
      </div>

      {sendError ? (
        <div className="mailSendError" role="alert">
          <span>{sendError}</span>
          <button type="button" className="mailSendRetry" onClick={() => void envoyer()}>
            Réessayer
          </button>
        </div>
      ) : null}

      <div className="mailComposeBody">
        <div className="mailComposeRow mailComposeRowDe">
          <span className="mailComposeRowLabel">De</span>
          <span className="mailComposeRowValue">
            {de.nom} · {de.sous_titre}
          </span>
        </div>

        {champPills("À", a, queryA, setQueryA, "a", excludeA, suggestionsA)}

        {showCc ? (
          <>
            {champPills("Cc", cc, queryCc, setQueryCc, "cc", excludeCc, suggestionsCc)}
            {champPills("Cci", cci, queryCci, setQueryCci, "cci", excludeCci, suggestionsCci)}
          </>
        ) : null}

        <label className="mailComposeRow mailComposeRowObjet">
          <span className="mailComposeRowLabel">Objet</span>
          <input
            className="mailObjetInput"
            type="text"
            value={objet}
            maxLength={200}
            onChange={(e) => {
              setObjet(e.target.value);
              markDirty();
            }}
            placeholder="Objet du message"
          />
        </label>

        <div className="mailEditorWrap">
          <div
            ref={bodyRef}
            className="mailEditor"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Corps du message"
            onInput={() => {
              markDirty();
              setCorps(bodyRef.current?.innerHTML ?? "");
              refreshFormatState();
              setCollage(null);
            }}
            onPaste={surColler}
            onKeyUp={refreshFormatState}
            onMouseUp={refreshFormatState}
            onFocus={refreshFormatState}
          />
          {corpsVide ? (
            <div className="mailEditorPlaceholder" aria-hidden="true">
              Écrivez votre message…
            </div>
          ) : null}
        </div>

        {pieces.length > 0 ? (
          <div className="mailPieceList">
            {pieces.map((p) => (
              <div key={p.localId} className={`mailPiece ${p.erreur ? "mailPieceError" : ""}`}>
                <IconPieceJointe nom={p.nom} />
                <span className="mailPieceInfo">
                  <span className="mailPieceName" title={p.nom}>
                    {p.nom}
                  </span>
                  {p.erreur ? (
                    <span className="mailPieceErrText">{p.erreur}</span>
                  ) : !p.id ? (
                    <span className="mailPieceProgressRow">
                      <span
                        className="mailPieceProgress"
                        role="progressbar"
                        aria-label={`Envoi de ${p.nom}`}
                        aria-valuenow={Math.round(p.progression)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <span className="mailPieceProgressBar" style={{ width: `${p.progression}%` }} />
                      </span>
                      <span className="mailPieceProgressPct">{Math.round(p.progression)} %</span>
                    </span>
                  ) : (
                    <span className="mailPieceSize">{tailleFr(p.taille)}</span>
                  )}
                </span>
                <button
                  type="button"
                  className="mailPieceRemove"
                  aria-label={`Retirer ${p.nom}`}
                  title="Retirer"
                  onClick={() => {
                    setPieces((prev) => prev.filter((x) => x.localId !== p.localId));
                    markDirty();
                  }}
                >
                  <IconClose size={15} />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mailSaveState mailSaveStateMobile mailMobileOnly" aria-live="polite">
          {saveState === "saving" ? "Enregistrement…" : null}
          {saveState === "saved" && savedAt ? `Brouillon enregistré à ${savedAt}` : null}
          {saveState === "error" ? (
            <>
              Brouillon non enregistré —{" "}
              <button type="button" className="mailInlineBtn" onClick={() => void saveBrouillon()}>
                Réessayer
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className={`mailActionBar ${formatVisible ? "" : "mailActionBarSolo"}`}>
        <div className="mailSendGroup">
          <button type="button" className="mailSendBtn" disabled={sending} onClick={() => void envoyer()}>
            <span>{sending ? "Envoi…" : "Envoyer"}</span>
          </button>
          <button
            type="button"
            className="mailSendCaret"
            aria-label="Programmer l'envoi"
            title="Programmer l'envoi"
            aria-haspopup="dialog"
            aria-expanded={programOpen}
            onClick={() => setProgramOpen(true)}
          >
            <IconChevronDown size={15} />
          </button>
        </div>

        {formatVisible ? (
          <div className="mailFormatBar" role="toolbar" aria-label="Mise en forme">
            <button
              type="button"
              className={`mailFmtBtn ${bold ? "mailFmtBtnActive" : ""}`}
              aria-label="Gras"
              title="Gras (Ctrl+B)"
              aria-pressed={bold}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("bold")}
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              className={`mailFmtBtn ${italic ? "mailFmtBtnActive" : ""}`}
              aria-label="Italique"
              title="Italique (Ctrl+I)"
              aria-pressed={italic}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("italic")}
            >
              <em>I</em>
            </button>
            <button
              type="button"
              className={`mailFmtBtn ${underline ? "mailFmtBtnActive" : ""}`}
              aria-label="Souligné"
              title="Souligné (Ctrl+U)"
              aria-pressed={underline}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("underline")}
            >
              <u>U</u>
            </button>
            <span className="mailFmtSep mailFmtDesktopOnly" aria-hidden="true" />
            <div className="mailColorWrap mailFmtDesktopOnly">
              <button
                type="button"
                className={`mailFmtBtn ${showColors ? "mailFmtBtnActive" : ""}`}
                aria-label="Couleur du texte"
                title="Couleur du texte"
                aria-haspopup="menu"
                aria-expanded={showColors}
                onMouseDown={(e) => e.preventDefault()}
                onClick={ouvrirCouleurs}
              >
                <span className="mailFmtColorA">A</span>
              </button>
            </div>
            <button
              type="button"
              className={`mailFmtBtn mailFmtDesktopOnly ${align === "left" ? "mailFmtBtnActive" : ""}`}
              aria-label="Aligner à gauche"
              title="Aligner à gauche"
              aria-pressed={align === "left"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("justifyLeft")}
            >
              <IconAlignLeft size={17} />
            </button>
            <button
              type="button"
              className={`mailFmtBtn mailFmtDesktopOnly ${align === "center" ? "mailFmtBtnActive" : ""}`}
              aria-label="Centrer"
              title="Centrer"
              aria-pressed={align === "center"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("justifyCenter")}
            >
              <IconAlignCenter size={17} />
            </button>
            <button
              type="button"
              className={`mailFmtBtn mailFmtDesktopOnly ${align === "right" ? "mailFmtBtnActive" : ""}`}
              aria-label="Aligner à droite"
              title="Aligner à droite"
              aria-pressed={align === "right"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("justifyRight")}
            >
              <IconAlignRight size={17} />
            </button>
            <button
              type="button"
              className={`mailFmtBtn mailFmtDesktopOnly ${align === "justify" ? "mailFmtBtnActive" : ""}`}
              aria-label="Justifier"
              title="Justifier"
              aria-pressed={align === "justify"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("justifyFull")}
            >
              <IconAlignJustify size={17} />
            </button>
            <button
              type="button"
              className="mailFmtBtn"
              aria-label="Liste à puces"
              title="Liste à puces"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("insertUnorderedList")}
            >
              •
            </button>
            <button
              type="button"
              className="mailFmtBtn mailFmtDesktopOnly"
              aria-label="Liste numérotée"
              title="Liste numérotée"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => exec("insertOrderedList")}
            >
              1.
            </button>
            <span className="mailFmtSep mailFmtDesktopOnly" aria-hidden="true" />
            <button
              type="button"
              className="mailFmtBtn mailFmtDesktopOnly"
              aria-label="Joindre un fichier"
              title="Joindre un fichier"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconPaperclip size={17} />
            </button>
            <button
              type="button"
              className="mailFmtBtn"
              aria-label="Insérer un lien"
              title="Insérer un lien"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const url = window.prompt("Adresse du lien :", "https://");
                if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) {
                  exec("createLink", url.trim());
                }
              }}
            >
              <IconLink size={17} />
            </button>
            <button
              type="button"
              className="mailFmtBtn mailFmtDesktopOnly"
              aria-label="Insérer une photo"
              title="Insérer une photo"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconImage size={17} />
            </button>
          </div>
        ) : null}

        <span className="mailComposeBarSpacer" />
        <div className="mailActionEnd">
          <button
            type="button"
            className="mailIconBtn mailIconBtnDanger mailFmtDesktopOnly"
            aria-label="Supprimer le brouillon"
            title="Supprimer le brouillon"
            onClick={() => void supprimerBrouillon()}
          >
            <IconTrash size={19} />
          </button>
          <div className="mailMenuWrap">
            <button
              type="button"
              className="mailIconBtn"
              aria-label="Plus d'options"
              title="Plus d'options"
              aria-haspopup="menu"
              aria-expanded={menuPlus}
              onClick={() => setMenuPlus((v) => !v)}
            >
              <IconMore size={19} />
            </button>
            {menuPlus ? renderMenuPlus(false) : null}
          </div>
        </div>
      </div>

      {menuPlus ? (
        <button
          type="button"
          className="mailMenuBackdrop"
          aria-label="Fermer le menu"
          tabIndex={-1}
          onClick={() => setMenuPlus(false)}
        />
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.gif,.webp,.zip"
        className="mailHiddenInput"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          for (const f of files) {
            await televerser(f);
          }
          e.target.value = "";
        }}
      />

      {showColors && colorPos ? (
        <>
          <button
            type="button"
            className="mailColorBackdrop"
            aria-label="Fermer la palette de couleurs"
            tabIndex={-1}
            onClick={fermerCouleurs}
          />
          <div
            className="mailColorMenu"
            role="dialog"
            aria-label="Couleur du texte"
            style={{ left: colorPos.left, bottom: colorPos.bottom }}
          >
            <div className="mailColorGrid" role="group" aria-label="Palette de couleurs">
              {PALETTE_COULEURS_TEXTE.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="mailColorSwatch"
                  style={{ background: c.valeur }}
                  title={c.label}
                  aria-label={c.label}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    appliquerCouleur(c.valeur);
                    fermerCouleurs();
                  }}
                />
              ))}
            </div>
            <label className="mailColorCustom">
              <span>Couleur personnalisée…</span>
              <input
                type="color"
                className="mailColorInput"
                aria-label="Couleur personnalisée"
                onChange={(e) => {
                  const valeur = e.target.value;
                  appliquerCouleur(valeur);
                  fermerCouleurs();
                }}
              />
            </label>
          </div>
        </>
      ) : null}

      {collage ? (
        <div
          ref={collageRef}
          className="mailPasteMenu"
          role="dialog"
          aria-label="Options de collage"
          style={{ left: collage.left, top: collage.top }}
        >
          <button
            type="button"
            className="mailPasteBtn mailPasteBtnPrimary"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => appliquerCollage("forme")}
          >
            Coller avec la mise en forme
          </button>
          <button
            type="button"
            className="mailPasteBtn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => appliquerCollage("brut")}
          >
            Coller en texte brut
          </button>
        </div>
      ) : null}

      {programOpen ? (
        <div className="mailDialogLayer">
          <button
            type="button"
            className="mailDialogBackdrop"
            aria-label="Fermer"
            tabIndex={-1}
            onClick={() => setProgramOpen(false)}
          />
          <div className="mailDialog" role="dialog" aria-modal="true" aria-label="Programmer l'envoi">
            <h2 className="mailDialogTitle">Programmer l&apos;envoi</h2>
            <label className="mailDialogField">
              <span>Date et heure d&apos;envoi</span>
              <input
                type="datetime-local"
                className="mailDialogInput"
                value={programmeLe}
                onChange={(e) => setProgrammeLe(e.target.value)}
              />
            </label>
            {programError ? (
              <p className="mailFieldError" role="alert">
                {programError}
              </p>
            ) : null}
            <div className="mailDialogActions">
              <button
                type="button"
                className="mailDialogBtn"
                onClick={() => {
                  setProgramOpen(false);
                  setProgramError(null);
                }}
              >
                Annuler
              </button>
              <button
                type="button"
                className="mailDialogBtn mailDialogBtnPrimary"
                disabled={!programmeLe || sending}
                onClick={() => {
                  if (new Date(programmeLe).getTime() <= Date.now()) {
                    setProgramError("Choisissez une date et une heure futures.");
                    return;
                  }
                  void envoyer(new Date(programmeLe).toISOString());
                }}
              >
                {sending ? "Programmation…" : "Programmer"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
