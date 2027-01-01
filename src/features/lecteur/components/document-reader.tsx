"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { BoutonRetour } from "@/components/bouton-retour";
import { formatTaille } from "@/features/encadrement/domain/types";
import {
  bandeauConversionPdf,
  bornerZoom,
  LECTEUR_PAGES_MAX,
  LECTEUR_TEXTE_MAX_OCTETS,
  LECTEUR_ZOOM_PAS,
  messageErreurLecture,
  sousTitreLecteur,
  type LecteurDocument,
} from "../domain/lecteur";
import styles from "./document-reader.module.css";

export type DocumentReaderProps = {
  /** Documents du même message ou du même dossier (panneau « Pièces jointes (N) »). */
  documents: LecteurDocument[];
  actifId: string;
  /** Chemin de base des pages du lecteur : /enseignant/messages/lecteur… */
  lienBase: string;
  retourHref: string;
  retourParent: string;
  /** Titre du panneau latéral : « Pièces jointes » ou « Documents ». */
  listeTitre?: string;
};

function tailleFr(taille: number): string {
  return formatTaille(taille).replace(".", ",");
}

/* -------------------------------- Icônes -------------------------------- */

function IconeMoins() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function IconePlus() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="5" y1="12" x2="19" y2="12" />
      <line x1="12" y1="5" x2="12" y2="19" />
    </svg>
  );
}

function IconeRotation() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <polyline points="21 3 21 9 15 9" />
    </svg>
  );
}

function IconePleinEcran() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function IconeQuitterPleinEcran() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

function IconeTelecharger() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function IconeAlerte() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

function IconeFichier() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function BadgeType({ doc, actif }: { doc: LecteurDocument; actif: boolean }) {
  const court = doc.typeLabel.length > 5 ? doc.typeLabel.slice(0, 4) : doc.typeLabel;
  return (
    <span className={`${styles.badge} ${actif ? styles.badgeActif : ""}`} aria-hidden="true">
      <span className={styles.badgeTexte}>{court}</span>
    </span>
  );
}

/* --------------------------- États et cartes ---------------------------- */

function EtatChargement({ texte }: { texte: string }) {
  return (
    <div className={styles.etat} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span>{texte}</span>
    </div>
  );
}

function CarteFichier({
  doc,
  message,
  alerte = false,
  onReessayer,
}: {
  doc: LecteurDocument;
  message: string;
  alerte?: boolean;
  onReessayer?: () => void;
}) {
  const court = doc.typeLabel.length > 6 ? doc.typeLabel.slice(0, 6) : doc.typeLabel;
  return (
    <div className={styles.etat}>
      <div className={styles.carte}>
        <span className={styles.carteIcone} aria-hidden="true">{court}</span>
        <p className={styles.carteNom}>{doc.nom}</p>
        <p className={styles.carteMeta}>
          {doc.typeLabel}
          {doc.taille > 0 ? ` · ${tailleFr(doc.taille)}` : ""}
        </p>
        <p className={styles.carteMsg} role={alerte ? "alert" : undefined}>{message}</p>
        <div className={styles.carteActions}>
          <a className={styles.carteBtn} href={doc.downloadUrl} download={doc.nom}>
            <IconeTelecharger />
            Télécharger
          </a>
          {onReessayer ? (
            <button type="button" className={`${styles.carteBtn} ${styles.carteBtnSecondaire}`} onClick={onReessayer}>
              Réessayer
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Visionneuse PDF -------------------------- */

type PagePdfProps = {
  doc: PDFDocumentProxy;
  numero: number;
  zoom: number;
  rotation: number;
  largeur: number;
};

function PagePdf({ doc, numero, zoom, rotation, largeur }: PagePdfProps) {
  const blocRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = blocRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const zone = el.closest("[data-zone-defilement]");
    const obs = new IntersectionObserver(
      (entrees) => {
        if (entrees.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { root: zone instanceof Element ? zone : null, rootMargin: "900px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || largeur <= 0) return;
    let annule = false;
    let tache: RenderTask | null = null;
    void (async () => {
      try {
        const page = await doc.getPage(numero);
        if (annule) return;
        const rot = (page.rotate + rotation) % 360;
        const base = page.getViewport({ scale: 1, rotation: rot });
        const echelle = (largeur / base.width) * (zoom / 100);
        const viewport = page.getViewport({ scale: echelle, rotation: rot });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        setDims({ w: Math.floor(viewport.width), h: Math.floor(viewport.height) });
        const ctx = canvas.getContext("2d");
        if (!ctx || annule) return;
        tache = page.render({
          canvasContext: ctx,
          viewport,
          ...(dpr !== 1 ? { transform: [dpr, 0, 0, dpr, 0, 0] } : {}),
        });
        await tache.promise;
      } catch (e) {
        const nom = (e as { name?: string } | null)?.name;
        if (annule || nom === "RenderingCancelledException") return;
      }
    })();
    return () => {
      annule = true;
      try {
        tache?.cancel();
      } catch {
        /* tâche déjà terminée */
      }
    };
  }, [visible, doc, numero, zoom, rotation, largeur]);

  return (
    <div
      ref={blocRef}
      className={styles.pagePdf}
      data-pdf-page={numero}
      style={dims ? { width: dims.w, height: dims.h } : undefined}
    >
      <canvas ref={canvasRef} role="img" aria-label={`Page ${numero}`} />
    </div>
  );
}

function VisionneusePdf({
  url,
  nom,
  typeLabel,
  taille,
  zoom,
  rotation,
  onPages,
}: {
  url: string;
  nom: string;
  typeLabel: string;
  taille: number;
  zoom: number;
  rotation: number;
  onPages: (nb: number) => void;
}) {
  const listeRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [nb, setNb] = useState(0);
  const [largeur, setLargeur] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [essai, setEssai] = useState(0);
  const onPagesRef = useRef(onPages);
  onPagesRef.current = onPages;

  useEffect(() => {
    let annule = false;
    let docLocal: PDFDocumentProxy | null = null;
    setChargement(true);
    setErreur(null);
    setDoc(null);
    setNb(0);
    void (async () => {
      try {
        // Même origine, session de l'utilisateur : la route existante contrôle l'accès.
        const res = await fetch(url, { credentials: "same-origin" });
        if (!res.ok) {
          if (!annule) {
            setErreur(messageErreurLecture(res.status));
            setChargement(false);
          }
          return;
        }
        const donnees = new Uint8Array(await res.arrayBuffer());
        if (annule) return;
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const charge = await pdfjs.getDocument({ data: donnees }).promise;
        docLocal = charge;
        if (annule) {
          void charge.destroy();
          return;
        }
        setDoc(charge);
        setNb(charge.numPages);
        onPagesRef.current(charge.numPages);
        setChargement(false);
      } catch {
        if (!annule) {
          setErreur(messageErreurLecture(0));
          setChargement(false);
        }
      }
    })();
    return () => {
      annule = true;
      try {
        void docLocal?.destroy();
      } catch {
        /* déjà détruit */
      }
    };
  }, [url, essai]);

  useEffect(() => {
    const el = listeRef.current;
    if (!el) return;
    const maj = (l: number) => setLargeur(Math.max(0, Math.floor(l)));
    maj(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver((entrees) => {
      for (const e of entrees) maj(e.contentRect.width);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [doc, erreur]);

  if (erreur) {
    return (
      <CarteFichier
        doc={{ id: url, nom, kind: "pdf", typeLabel, taille, url, downloadUrl: url }}
        message={erreur}
        alerte
        onReessayer={() => setEssai((n) => n + 1)}
      />
    );
  }
  if (chargement) return <EtatChargement texte="Chargement du document…" />;

  const affichees = Math.min(nb, LECTEUR_PAGES_MAX);
  return (
    <div ref={listeRef} className={styles.pdfListe}>
      {doc && largeur > 0
        ? Array.from({ length: affichees }, (_, i) => (
            <PagePdf key={i + 1} doc={doc} numero={i + 1} zoom={zoom} rotation={rotation} largeur={largeur} />
          ))
        : null}
      {nb > LECTEUR_PAGES_MAX ? (
        <p className={styles.notePdf}>
          Seules les {LECTEUR_PAGES_MAX} premières pages sont affichées. Téléchargez le fichier pour le consulter en entier.
        </p>
      ) : null}
    </div>
  );
}

/* ----------------------------- Visionneuse image ------------------------ */

function VisionneuseImage({
  doc,
  zoom,
  rotation,
}: {
  doc: LecteurDocument;
  zoom: number;
  rotation: number;
}) {
  const cadreRef = useRef<HTMLDivElement>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [largeur, setLargeur] = useState(0);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    const el = cadreRef.current;
    if (!el) return;
    const maj = (l: number) => setLargeur(Math.max(0, Math.floor(l)));
    maj(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver((entrees) => {
      for (const e of entrees) maj(e.contentRect.width);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  if (erreur) {
    return <CarteFichier doc={doc} message={messageErreurLecture(0)} alerte />;
  }

  const rot = ((rotation % 360) + 360) % 360;
  const quart = rot === 90 || rot === 270;
  const marge = 32;
  let w = 0;
  let h = 0;
  if (nat && largeur > marge) {
    const echelle = Math.min((largeur - marge) / nat.w, 1) * (zoom / 100);
    w = Math.max(1, Math.round(nat.w * echelle));
    h = Math.max(1, Math.round(nat.h * echelle));
  }

  return (
    <div ref={cadreRef} className={styles.imageCadre}>
      <div
        className={styles.imageBoite}
        style={w > 0 ? { width: quart ? h : w, height: quart ? w : h } : undefined}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={nat ? styles.image : styles.imageChargement}
          src={doc.url}
          alt={doc.nom}
          draggable={false}
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onError={() => setErreur(true)}
          style={w > 0 ? { width: w, height: h, transform: `rotate(${rot}deg)` } : undefined}
        />
      </div>
    </div>
  );
}

/* ----------------------------- Visionneuse texte ------------------------ */

function VisionneuseTexte({ doc }: { doc: LecteurDocument }) {
  const [etat, setEtat] = useState<"chargement" | "ok" | "erreur" | "illisible" | "trop">("chargement");
  const [message, setMessage] = useState("");
  const [texte, setTexte] = useState("");

  useEffect(() => {
    let annule = false;
    setEtat("chargement");
    void (async () => {
      try {
        const res = await fetch(doc.url, { credentials: "same-origin" });
        if (!res.ok) {
          if (!annule) {
            setMessage(messageErreurLecture(res.status));
            setEtat("erreur");
          }
          return;
        }
        const buf = await res.arrayBuffer();
        if (annule) return;
        if (buf.byteLength > LECTEUR_TEXTE_MAX_OCTETS) {
          setEtat("trop");
          return;
        }
        const octets = new Uint8Array(buf);
        if (octets.includes(0)) {
          setEtat("illisible");
          return;
        }
        // Lecture brute, jamais interprétée comme HTML (React échappe le texte).
        const decode = new TextDecoder("utf-8", { fatal: false }).decode(octets);
        setTexte(decode);
        setEtat("ok");
      } catch {
        if (!annule) {
          setMessage(messageErreurLecture(0));
          setEtat("erreur");
        }
      }
    })();
    return () => {
      annule = true;
    };
  }, [doc.url]);

  if (etat === "chargement") return <EtatChargement texte="Chargement du document…" />;
  if (etat === "erreur") return <CarteFichier doc={doc} message={message} alerte />;
  if (etat === "trop") {
    return (
      <CarteFichier
        doc={doc}
        message="Ce fichier est trop volumineux pour un aperçu texte. Téléchargez-le pour le consulter."
      />
    );
  }
  if (etat === "illisible") {
    return (
      <CarteFichier
        doc={doc}
        message="Ce fichier ne peut pas être affiché comme texte. Téléchargez-le pour le consulter."
      />
    );
  }
  return (
    <pre className={styles.texte} tabIndex={0} aria-label={`Contenu de ${doc.nom}`}>
      {texte}
    </pre>
  );
}

/* ------------------------------- Lecteur -------------------------------- */

export function DocumentReader({
  documents,
  actifId,
  lienBase,
  retourHref,
  retourParent,
  listeTitre = "Pièces jointes",
}: DocumentReaderProps) {
  const doc = useMemo(
    () => documents.find((d) => d.id === actifId) ?? documents[0],
    [documents, actifId],
  );
  const racineRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [page, setPage] = useState(1);
  const [nbPages, setNbPages] = useState<number | null>(null);
  const [pleinEcran, setPleinEcran] = useState(false);

  const docId = doc?.id ?? "";

  // Nouveau document : on repart du début (zoom, rotation, page, défilement).
  useEffect(() => {
    setZoom(100);
    setRotation(0);
    setPage(1);
    setNbPages(null);
    zoneRef.current?.scrollTo({ top: 0, left: 0 });
  }, [docId]);

  useEffect(() => {
    const surChangement = () => setPleinEcran(document.fullscreenElement === racineRef.current);
    document.addEventListener("fullscreenchange", surChangement);
    return () => document.removeEventListener("fullscreenchange", surChangement);
  }, []);

  const majPage = useCallback(() => {
    const zone = zoneRef.current;
    if (!zone) return;
    const blocs = zone.querySelectorAll<HTMLElement>("[data-pdf-page]");
    if (!blocs.length) return;
    const rectZone = zone.getBoundingClientRect();
    const repere = rectZone.top + zone.clientHeight * 0.35;
    let courante = 1;
    for (const b of blocs) {
      const r = b.getBoundingClientRect();
      if (r.top <= repere) courante = Number(b.dataset.pdfPage) || courante;
      else break;
    }
    if (zone.scrollTop + zone.clientHeight >= zone.scrollHeight - 2) {
      const dernier = blocs[blocs.length - 1];
      courante = Number(dernier.dataset.pdfPage) || courante;
    }
    setPage((p) => (p === courante ? p : courante));
  }, []);

  const rafRef = useRef<number | null>(null);
  const surDefilement = useCallback(() => {
    if (rafRef.current !== null) return;
    const lancer = () => {
      rafRef.current = null;
      majPage();
    };
    if (typeof requestAnimationFrame === "undefined") lancer();
    else rafRef.current = requestAnimationFrame(lancer);
  }, [majPage]);

  useEffect(
    () => () => {
      if (rafRef.current !== null && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  if (!doc) return null;

  const estPdf = doc.kind === "pdf" || (doc.kind === "office" && Boolean(doc.convertUrl));
  const estImage = doc.kind === "image";
  const estTexte = doc.kind === "text";
  const affichable = estPdf || estImage;
  const zoomable = affichable;
  const urlPdf = doc.kind === "office" ? doc.convertUrl ?? null : doc.kind === "pdf" ? doc.url : null;
  const bandeau = doc.kind === "office" && doc.convertUrl ? bandeauConversionPdf(doc.typeLabel) : null;
  const sousTitre = sousTitreLecteur(
    { kind: estPdf && doc.kind === "office" ? "office" : doc.kind, typeLabel: doc.typeLabel, convertUrl: doc.convertUrl },
    estPdf ? nbPages : null,
  );

  const reduire = () => setZoom((z) => bornerZoom(z - LECTEUR_ZOOM_PAS));
  const augmenter = () => setZoom((z) => bornerZoom(z + LECTEUR_ZOOM_PAS));
  const pivoter = () => setRotation((r) => (r + 90) % 360);
  const basculerPleinEcran = () => {
    const el = racineRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.().catch(() => {
        /* plein écran refusé par le navigateur */
      });
    }
  };

  const compteurTexte = nbPages !== null ? `Page ${Math.min(page, nbPages)} / ${nbPages}` : null;

  const boutonsZoom = (
    <>
      <button
        type="button"
        className={styles.iconeBtn}
        onClick={reduire}
        disabled={zoom <= 50}
        aria-label="Réduire le zoom"
      >
        <IconeMoins />
      </button>
      <span className={styles.pourcentage} aria-live="polite" aria-label={`Zoom ${zoom} pour cent`}>
        {zoom} %
      </span>
      <button
        type="button"
        className={styles.iconeBtn}
        onClick={augmenter}
        disabled={zoom >= 300}
        aria-label="Augmenter le zoom"
      >
        <IconePlus />
      </button>
    </>
  );

  const boutonRotation = (
    <button type="button" className={styles.iconeBtn} onClick={pivoter} aria-label="Pivoter de 90 degrés">
      <IconeRotation />
    </button>
  );

  return (
    <div ref={racineRef} className={styles.reader}>
      {/* En-tête simple : téléphone et tablette */}
      <header className={styles.enteteMobile}>
        <BoutonRetour href={retourHref} parent={retourParent} />
        <div className={styles.enteteTitres}>
          <h1 className={styles.enteteNom} title={doc.nom}>{doc.nom}</h1>
          <span className={styles.enteteSous}>{sousTitre}</span>
        </div>
        <a
          className={styles.iconeBtn}
          href={doc.downloadUrl}
          download={doc.nom}
          aria-label={`Télécharger ${doc.nom}`}
        >
          <IconeTelecharger />
        </a>
      </header>

      {/* Barre supérieure : ordinateur */}
      <header className={styles.topbar}>
        <div className={styles.topGauche}>
          <BoutonRetour href={retourHref} parent={retourParent} />
          <h1 className={styles.topTitre} title={doc.nom}>{doc.nom}</h1>
        </div>
        <div className={styles.topActions}>
          {compteurTexte ? (
            <span className={styles.compteur} aria-live="polite">{compteurTexte}</span>
          ) : null}
          {zoomable ? <div className={styles.groupeZoom} role="group" aria-label="Zoom">{boutonsZoom}</div> : null}
          {zoomable ? boutonRotation : null}
          <button
            type="button"
            className={`${styles.iconeBtn} ${pleinEcran ? styles.iconeBtnActif : ""}`}
            onClick={basculerPleinEcran}
            aria-label={pleinEcran ? "Quitter le plein écran" : "Plein écran"}
            aria-pressed={pleinEcran}
          >
            {pleinEcran ? <IconeQuitterPleinEcran /> : <IconePleinEcran />}
          </button>
          <a className={styles.btnTelecharger} href={doc.downloadUrl} download={doc.nom}>
            <IconeTelecharger />
            <span>Télécharger</span>
          </a>
        </div>
      </header>

      <div className={styles.corps}>
        {/* Panneau des pièces : ordinateur */}
        <aside className={styles.sidebar} aria-label={`${listeTitre} (${documents.length})`}>
          <p className={styles.sideTitre}>{listeTitre} ({documents.length})</p>
          <ul className={styles.sideListe}>
            {documents.map((d) => {
              const actif = d.id === doc.id;
              return (
                <li key={d.id}>
                  <Link
                    href={`${lienBase}/${encodeURIComponent(d.id)}`}
                    className={`${styles.piece} ${actif ? styles.pieceActive : ""}`}
                    aria-current={actif ? "page" : undefined}
                  >
                    <BadgeType doc={d} actif={actif} />
                    <span className={styles.pieceTexte}>
                      <span className={styles.pieceNom} title={d.nom}>{d.nom}</span>
                      <span className={styles.pieceType}>{d.typeLabel}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Zone du document */}
        <div
          ref={zoneRef}
          className={`${styles.zone} ${estImage ? styles.zoneImage : ""} ${estTexte ? styles.zoneTexte : ""} ${
            !affichable && !estTexte ? styles.zoneCarte : ""
          }`}
          data-zone-defilement
          role="region"
          aria-label={`Document ${doc.nom}`}
          tabIndex={0}
          onScroll={surDefilement}
        >
          {bandeau ? (
            <div className={styles.bandeau} role="note">
              <IconeAlerte />
              <span>{bandeau}</span>
            </div>
          ) : null}
          {urlPdf ? (
            <VisionneusePdf url={urlPdf} nom={doc.nom} typeLabel={doc.typeLabel} taille={doc.taille} zoom={zoom} rotation={rotation} onPages={setNbPages} />
          ) : estImage ? (
            <VisionneuseImage doc={doc} zoom={zoom} rotation={rotation} />
          ) : estTexte ? (
            <VisionneuseTexte doc={doc} />
          ) : doc.kind === "office" ? (
            <CarteFichier
              doc={doc}
              message="L'aperçu de ce format n'est pas encore disponible. Le fichier d'origine reste téléchargeable."
            />
          ) : (
            <CarteFichier
              doc={doc}
              message="Ce type de fichier ne peut pas être prévisualisé. Téléchargez-le pour le consulter."
            />
          )}
        </div>
      </div>

      {/* Barre inférieure : téléphone et tablette */}
      {affichable ? (
        <div className={styles.barreBas}>
          <span className={styles.compteurMobile}>{compteurTexte ?? ""}</span>
          <div className={styles.groupeZoomMobile} role="group" aria-label="Zoom">
            {boutonsZoom}
          </div>
          <div className={styles.barreBasDroite}>{boutonRotation}</div>
        </div>
      ) : null}
    </div>
  );
}
