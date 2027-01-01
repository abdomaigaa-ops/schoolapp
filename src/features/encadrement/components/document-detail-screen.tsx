"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { EspacePied } from "@/components/espace-pied";
import { formatTailleFichier } from "@/features/support-cours/domain/rules";
import { api } from "../api/client";
import type { EncadrementDocumentView, StatutDocument } from "../domain/types";
import { DeposerDocumentDialog } from "./deposer-document-dialog";

function tonStatut(statut: string): string {
  if (statut === "valide") return "bg-[#e3f4e8] text-[#166534]";
  if (statut === "commente") return "bg-[#fdf3e0] text-[#8a5a12]";
  return "bg-[#e8eef7] text-[#1B4B89]";
}

const STATUTS: readonly [StatutDocument, string][] = [
  ["a_relire", "À relire"],
  ["commente", "Commenté"],
  ["valide", "Validé"],
];

export function DocumentDetailScreen({
  doc,
  encadrementId,
  dossierId,
  nomDossier,
  encadre,
  niveau,
  peutValider,
  retourHref,
}: {
  doc: EncadrementDocumentView;
  encadrementId: string;
  dossierId: string;
  nomDossier: string;
  encadre: { id: string; nom: string; prenom: string; matricule: string };
  niveau: string;
  peutValider: boolean;
  retourHref: string;
}) {
  const router = useRouter();
  const [courant, setCourant] = useState(doc);
  const [statutEnvoi, setStatutEnvoi] = useState(false);
  const [erreurStatut, setErreurStatut] = useState<string | null>(null);
  const [confirmerValidation, setConfirmerValidation] = useState(false);
  const [commentaire, setCommentaire] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [upload, setUpload] = useState(false);
  const [annonce, setAnnonce] = useState("");

  useEffect(() => {
    setCourant(doc);
  }, [doc]);

  const nomComplet = `${encadre.prenom} ${encadre.nom}`.trim();

  const appliquerStatut = async (statut: StatutDocument) => {
    if (statutEnvoi || courant.statut === statut) return;
    setStatutEnvoi(true);
    setErreurStatut(null);
    const res = await api.changerStatutDocument(courant.id, statut);
    setStatutEnvoi(false);
    setConfirmerValidation(false);
    if (!res.ok) {
      setErreurStatut(res.message);
      return;
    }
    setCourant(res.data);
    setAnnonce("Statut de relecture enregistré. Le doctorant est notifié.");
    router.refresh();
  };

  const ajouterObservation = async (event: React.FormEvent) => {
    event.preventDefault();
    setCommentError(null);
    const texte = commentaire.trim();
    if (!texte) {
      setCommentError("L'observation est obligatoire.");
      return;
    }
    setEnvoi(true);
    const res = await api.commenterDocument(courant.id, texte);
    setEnvoi(false);
    if (!res.ok) {
      setCommentError(res.message);
      return;
    }
    setCourant(res.data);
    setCommentaire("");
    setAnnonce("Observation enregistrée. Le doctorant est notifié.");
    router.refresh();
  };

  const objetReponse = `Document « ${courant.nom} » (v${courant.version_courante}) — observations`;
  const lienReponse =
    `/enseignant/messages/nouveau?correspondant=${encodeURIComponent(encadre.id)}` +
    `&encadrement=${encodeURIComponent(encadrementId)}` +
    `&objet=${encodeURIComponent(objetReponse)}` +
    `&document=${encodeURIComponent(courant.id)}`;

  const versionCourante = courant.versions.find((v) => v.numero === courant.version_courante) ?? courant.versions[0];
  const lecteurBase = `/enseignant/encadres/${encodeURIComponent(encadrementId)}/documents/lecteur/${encodeURIComponent(courant.id)}`;

  return (
    <section className="page support-page bg-white">
      <EnTetePilote
        title={courant.nom}
        subtitle={`${nomComplet} · ${niveau} · ${nomDossier}`}
        backHref={retourHref}
        backParent="Documents"
      />

      <div className="page-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 md:px-8">
        <div className="mx-auto flex w-full max-w-[860px] flex-col gap-4">
          {/* Carte document */}
          <div className="rounded-[10px] border border-[#dde1e8] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-[22px] items-center rounded-full bg-[#dce8f7] px-2.5 py-0.5 text-[11px] font-medium leading-none text-[#1B4B89]">
                v{courant.version_courante}
              </span>
              <span className={`inline-flex min-h-[22px] items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-none ${tonStatut(courant.statut)}`}>
                {courant.statut_label}
              </span>
              <span className="text-[12px] text-[#5f7083]">{courant.type}</span>
            </div>
            <p className="mt-2 break-words text-[13px] leading-snug text-[#26313d]">
              Document de {nomComplet} ({encadre.matricule}) — déposé le {courant.date_label}
              {versionCourante ? ` · ${versionCourante.nom_fichier} (${formatTailleFichier(versionCourante.taille) || `${versionCourante.taille} o`})` : ""}
            </p>
            {courant.note_version ? (
              <p className="mt-1 break-words text-[13px] leading-snug text-[#26313d]">
                Note de la version : {courant.note_version}
              </p>
            ) : null}
            <a
              href={lecteurBase}
              className="mt-3 inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg bg-[#1B4B89] px-4 text-[13px] font-semibold text-white hover:bg-[#163d70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
            >
              Ouvrir dans le lecteur
            </a>
          </div>

          {/* Statut de relecture */}
          <section aria-labelledby="doc-statut-titre" className="rounded-[10px] border border-[#dde1e8] bg-white px-4 py-3">
            <h2 id="doc-statut-titre" className="text-[14px] font-bold text-[#16202b]">
              Statut de relecture
            </h2>
            <p className="mt-1 text-[12px] leading-snug text-[#5f7083]">
              Le statut est visible par le doctorant. « Commenté » est posé automatiquement dès
              qu&apos;une observation est enregistrée.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {STATUTS.map(([statut, label]) => {
                const reserve = statut === "valide" && !peutValider;
                const actif = courant.statut === statut;
                return (
                  <button
                    key={statut}
                    type="button"
                    aria-pressed={actif}
                    disabled={statutEnvoi || actif || reserve}
                    title={reserve ? "La validation est réservée au directeur de thèse." : undefined}
                    onClick={() => {
                      if (statut === "valide") {
                        setConfirmerValidation(true);
                        return;
                      }
                      void appliquerStatut(statut);
                    }}
                    className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89] disabled:cursor-not-allowed disabled:opacity-60 ${
                      actif
                        ? "border-[#1B4B89] bg-[#1B4B89] text-white"
                        : "border-[#b9c6d8] bg-white text-[#1B4B89] hover:bg-[#f5f8fc]"
                    }`}
                  >
                    {actif && (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                    {label}
                  </button>
                );
              })}
            </div>
            {!peutValider && (
              <p className="mt-2 text-[12px] leading-snug text-[#5f7083]">
                En tant que co-encadrant, vous ne pouvez pas valider le document : la validation
                est réservée au directeur de thèse.
              </p>
            )}
            {confirmerValidation && (
              <div
                role="group"
                aria-label="Confirmation de la validation"
                className="mt-3 rounded-lg border border-[#b9c6d8] bg-[#f5f8fc] px-3 py-2"
              >
                <p className="text-[13px] leading-snug text-[#16202b]">
                  Valider « {courant.nom} » (v{courant.version_courante}) ? Le statut passera à
                  « Validé » et {nomComplet} sera notifié.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={statutEnvoi}
                    onClick={() => void appliquerStatut("valide")}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#1B4B89] bg-[#1B4B89] px-3 text-[13px] font-semibold text-white hover:bg-[#153c70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89] disabled:opacity-60"
                  >
                    {statutEnvoi ? "Validation…" : "Confirmer la validation"}
                  </button>
                  <button
                    type="button"
                    disabled={statutEnvoi}
                    onClick={() => setConfirmerValidation(false)}
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-3 text-[13px] font-semibold text-[#1B4B89] hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
            {erreurStatut && (
              <p role="alert" className="mt-2 text-[13px] leading-snug text-[#B42318]">
                {erreurStatut}
              </p>
            )}
          </section>

          {/* Versions */}
          <section aria-labelledby="doc-versions-titre" className="rounded-[10px] border border-[#dde1e8] bg-white px-4 py-3">
            <h2 id="doc-versions-titre" className="text-[14px] font-bold text-[#16202b]">
              Versions
            </h2>
            <ul className="mt-1">
              {courant.versions.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-3 border-b border-[#e3e8ef] py-2">
                  <span className="inline-flex min-h-[22px] shrink-0 items-center rounded-full bg-[#EEF1F6] px-2 text-[11px] font-semibold leading-none text-[#1B4B89]">
                    {v.libelle}
                  </span>
                  <div className="min-w-0 flex-1 basis-[200px]">
                    <p className="break-words text-[14px] font-bold leading-tight text-[#16202b]">{v.nom_fichier}</p>
                    <p className="mt-0.5 break-words text-[12px] leading-snug text-[#5f7083]">
                      {v.date_label} · {formatTailleFichier(v.taille) || `${v.taille} o`} ·{" "}
                      {v.depose_par === "encadre" ? "Déposé par l'encadré" : "Déposé par l'enseignant"}
                      {v.note_version ? ` — ${v.note_version}` : ""}
                    </p>
                  </div>
                  <a
                    href={`${lecteurBase}?v=${v.numero}`}
                    aria-label={`Ouvrir ${v.nom_fichier} (${v.libelle}) dans le lecteur`}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg bg-[#1B4B89] px-3 text-[12px] font-semibold text-white hover:bg-[#163d70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
                  >
                    Ouvrir
                  </a>
                  <a
                    href={`/api/v1/documents/${encodeURIComponent(courant.id)}/versions/${v.numero}/fichier`}
                    aria-label={`Télécharger ${v.nom_fichier} (${v.libelle})`}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-3 text-[12px] font-semibold text-[#1B4B89] hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
                  >
                    Télécharger
                  </a>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setUpload(true)}
              className="mt-3 inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-[#b9c6d8] bg-white px-3 text-[13px] font-semibold text-[#1B4B89] hover:bg-[#f5f8fc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
            >
              Déposer une nouvelle version
            </button>
          </section>

          {/* Observations de relecture */}
          <section aria-labelledby="doc-observations-titre" className="rounded-[10px] border border-[#dde1e8] bg-white px-4 py-3">
            <h2 id="doc-observations-titre" className="text-[14px] font-bold text-[#16202b]">
              Observations de relecture
            </h2>
            <p className="mt-1 text-[12px] leading-snug text-[#5f7083]">
              Les observations sont enregistrées sur le document et notifiées au doctorant, qui
              peut y répondre en déposant une nouvelle version.
            </p>
            {courant.commentaires.length === 0 ? (
              <p className="mt-2 text-[13px] text-[#5f7083]">Aucune observation pour le moment.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {courant.commentaires.map((c) => (
                  <li key={c.id} className="rounded-lg border border-[#e3e8ef] bg-[#f8fafc] px-3 py-2">
                    <p className="text-[12px] font-semibold text-[#26313d]">
                      {c.auteur} · {c.date_label}
                    </p>
                    <p className="mt-0.5 break-words whitespace-pre-line text-[13px] leading-snug text-[#26313d]">{c.texte}</p>
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={(e) => void ajouterObservation(e)} noValidate className="mt-4">
              <label htmlFor="encadrement-doc-observation" className="mb-1 block text-[13px] font-semibold text-[#26313d]">
                Ajouter une observation
              </label>
              <textarea
                id="encadrement-doc-observation"
                value={commentaire}
                maxLength={2000}
                onChange={(event) => {
                  setCommentaire(event.target.value);
                  if (commentError) setCommentError(null);
                }}
                placeholder="Observation de relecture à destination du doctorant"
                aria-invalid={Boolean(commentError)}
                aria-describedby={commentError ? "encadrement-doc-observation-erreur" : undefined}
                className={`min-h-[96px] w-full rounded-lg border px-3 py-2 text-base text-[#16202b] outline-none focus:border-[#1B4B89] focus:ring-2 focus:ring-[#1B4B89]/20 ${
                  commentError ? "border-[#B42318]" : "border-[#cfd8e3]"
                }`}
              />
              {commentError && (
                <p id="encadrement-doc-observation-erreur" role="alert" className="mt-2 text-[13px] leading-snug text-[#B42318]">
                  {commentError}
                </p>
              )}
              <div className="mt-3">
                <button
                  type="submit"
                  disabled={envoi}
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-[#1B4B89] bg-[#1B4B89] px-3 text-[13px] font-semibold text-white hover:bg-[#153c70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89] disabled:opacity-60"
                >
                  {envoi ? "Enregistrement…" : "Enregistrer l'observation"}
                </button>
              </div>
            </form>
          </section>

          {/* Répondre par message */}
          <section aria-labelledby="doc-reponse-titre" className="rounded-[10px] border border-[#dde1e8] bg-white px-4 py-3">
            <h2 id="doc-reponse-titre" className="text-[14px] font-bold text-[#16202b]">
              Répondre au doctorant par message
            </h2>
            <p className="mt-1 text-[12px] leading-snug text-[#5f7083]">
              Ouvre un nouveau message adressé à {nomComplet} avec la version courante du document
              en pièce jointe. Le doctorant pourra répondre dans le fil, avec une nouvelle version
              du document s&apos;il y a lieu.
            </p>
            <Link
              href={lienReponse}
              className="mt-3 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#1B4B89] bg-[#1B4B89] px-3 text-[13px] font-semibold text-white hover:bg-[#153c70] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4B89]"
            >
              Écrire à {nomComplet} avec le document joint
            </Link>
          </section>
        </div>
      </div>

      <footer className="page-foot mt-auto border-t border-[var(--border)] bg-[#eef2f7] px-4 py-1.5 text-center sm:px-6">
        <p className="foot-note justify-center text-[11px] text-[#6b7b8c]">
          <EspacePied espace="enseignant" />
        </p>
      </footer>

      <p aria-live="polite" className="sr-only">
        {annonce}
      </p>

      {upload && (
        <DeposerDocumentDialog
          dossiers={[{ id: dossierId, nom: nomDossier }]}
          dossierId={dossierId}
          documentId={courant.id}
          docNom={courant.nom}
          destination={nomDossier}
          onCancel={() => setUpload(false)}
          onUploaded={() => {
            setUpload(false);
            setAnnonce("Nouvelle version déposée.");
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
