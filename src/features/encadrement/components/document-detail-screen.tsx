"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EnTetePilote } from "@/components/en-tete-pilote";
import { EspacePied } from "@/components/espace-pied";
import { formatTailleFichier } from "@/features/support-cours/domain/rules";
import styles from "@/app/enseignant/encadrement/encadrement.module.css";
import { api } from "../api/client";
import type { EncadrementDocumentView, StatutDocument } from "../domain/types";
import { DeposerDocumentDialog } from "./deposer-document-dialog";

type Onglet = "document" | "versions" | "echanges";

const ONGLETS: readonly (readonly [Onglet, string])[] = [
  ["document", "Document"],
  ["versions", "Versions"],
  ["echanges", "Échanges"],
];

const STATUTS: readonly [StatutDocument, string][] = [
  ["a_relire", "À relire"],
  ["commente", "Commenté"],
  ["valide", "Validé"],
];

function classeStatut(statut: StatutDocument): string {
  if (statut === "valide") return styles.statusChipOk;
  if (statut === "commente") return styles.statusChipWarn;
  return "";
}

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
  const [onglet, setOnglet] = useState<Onglet>("document");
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
  const tailleVersionCourante = versionCourante
    ? formatTailleFichier(versionCourante.taille) || `${versionCourante.taille} o`
    : "";

  return (
    <section className={`page ${styles.root}`}>
      <div className={styles.s2Panel}>
        <EnTetePilote
          title={courant.nom}
          subtitle={`${nomComplet} · ${niveau} · ${nomDossier}`}
          backHref={retourHref}
          backParent="Documents"
        />

        <div className={styles.docTabs}>
          <div className={styles.segmented} role="tablist" aria-label="Onglets du document">
            {ONGLETS.map(([cle, label]) => (
              <button
                key={cle}
                type="button"
                role="tab"
                id={`doc-onglet-${cle}`}
                aria-selected={onglet === cle}
                aria-controls="doc-panneau"
                tabIndex={onglet === cle ? 0 : -1}
                className={`${styles.segmentedBtn} ${onglet === cle ? styles.segmentedBtnActive : ""}`}
                onClick={() => setOnglet(cle)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.s2Scroll}>
          <div
            id="doc-panneau"
            role="tabpanel"
            aria-labelledby={`doc-onglet-${onglet}`}
            className={styles.s2Grid}
          >
            {onglet === "document" && (
              <div>
                <dl className={styles.keyValueList}>
                  <div className={styles.keyValueRow}>
                    <dt className={styles.keyValueLabel}>Statut</dt>
                    <dd className={styles.keyValueValue}>
                      <span className={`${styles.statusChip} ${classeStatut(courant.statut)}`}>
                        {courant.statut_label}
                      </span>
                    </dd>
                  </div>
                  <div className={styles.keyValueRow}>
                    <dt className={styles.keyValueLabel}>Version</dt>
                    <dd className={styles.keyValueValue}>v{courant.version_courante}</dd>
                  </div>
                  <div className={styles.keyValueRow}>
                    <dt className={styles.keyValueLabel}>Type</dt>
                    <dd className={styles.keyValueValue}>{courant.type}</dd>
                  </div>
                  <div className={styles.keyValueRow}>
                    <dt className={styles.keyValueLabel}>Déposé le</dt>
                    <dd className={styles.keyValueValue}>{courant.date_label}</dd>
                  </div>
                  {versionCourante && (
                    <div className={styles.keyValueRow}>
                      <dt className={styles.keyValueLabel}>Fichier</dt>
                      <dd className={styles.keyValueValue}>
                        {versionCourante.nom_fichier} · {tailleVersionCourante}
                      </dd>
                    </div>
                  )}
                  {courant.note_version ? (
                    <div className={styles.keyValueRow}>
                      <dt className={styles.keyValueLabel}>Note de la version</dt>
                      <dd className={styles.keyValueValue}>{courant.note_version}</dd>
                    </div>
                  ) : null}
                  <div className={styles.keyValueRow}>
                    <dt className={styles.keyValueLabel}>Encadré</dt>
                    <dd className={styles.keyValueValue}>
                      {nomComplet} ({encadre.matricule})
                    </dd>
                  </div>
                  <div className={styles.keyValueRow}>
                    <dt className={styles.keyValueLabel}>Dossier</dt>
                    <dd className={styles.keyValueValue}>{nomDossier}</dd>
                  </div>
                </dl>
              </div>
            )}

            {onglet === "versions" && (
              <section aria-labelledby="doc-versions-titre">
                <h2 id="doc-versions-titre" className={styles.sectionTitle}>
                  Versions
                </h2>
                <ul className={styles.jalonsList}>
                  {courant.versions.map((v) => (
                    <li key={v.id} className={styles.docVersionRow}>
                      <span className={styles.docVersionTag}>{v.libelle}</span>
                      <div className={styles.docVersionMain}>
                        <p className={styles.docVersionNom}>{v.nom_fichier}</p>
                        <p className={styles.docVersionMeta}>
                          {v.date_label} · {formatTailleFichier(v.taille) || `${v.taille} o`} ·{" "}
                          {v.depose_par === "encadre" ? "Déposé par l'encadré" : "Déposé par l'enseignant"}
                          {v.note_version ? ` — ${v.note_version}` : ""}
                        </p>
                      </div>
                      <span className={styles.docVersionActions}>
                        <a
                          href={`${lecteurBase}?v=${v.numero}`}
                          aria-label={`Ouvrir ${v.nom_fichier} (${v.libelle}) dans le lecteur`}
                          className={`${styles.btnPrimary} ${styles.btnSmall}`}
                        >
                          Ouvrir
                        </a>
                        <a
                          href={`/api/v1/documents/${encodeURIComponent(courant.id)}/versions/${v.numero}/fichier`}
                          aria-label={`Télécharger ${v.nom_fichier} (${v.libelle})`}
                          className={`${styles.btnSecondary} ${styles.btnSmall}`}
                        >
                          Télécharger
                        </a>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {onglet === "echanges" && (
              <>
                <section aria-labelledby="doc-statut-titre">
                  <h2 id="doc-statut-titre" className={styles.sectionTitle}>
                    Statut de relecture
                  </h2>
                  <p className={styles.hintText}>
                    Le statut est visible par le doctorant. « Commenté » est posé automatiquement dès
                    qu&apos;une observation est enregistrée.
                  </p>
                  <div className={styles.docActions}>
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
                          className={`${actif ? styles.btnPrimary : styles.btnSecondary} ${styles.btnSmall}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  {!peutValider && (
                    <p className={styles.hintText} style={{ marginTop: 6 }}>
                      En tant que co-encadrant, vous ne pouvez pas valider le document : la
                      validation est réservée au directeur de thèse.
                    </p>
                  )}
                  {confirmerValidation && (
                    <div role="group" aria-label="Confirmation de la validation" className={styles.docConfirm}>
                      <p className={styles.docConfirmTexte}>
                        Valider « {courant.nom} » (v{courant.version_courante}) ? Le statut passera à
                        « Validé » et {nomComplet} sera notifié.
                      </p>
                      <div className={styles.docConfirmActions}>
                        <button
                          type="button"
                          disabled={statutEnvoi}
                          onClick={() => void appliquerStatut("valide")}
                          className={`${styles.btnPrimary} ${styles.btnSmall}`}
                        >
                          {statutEnvoi ? "Validation…" : "Confirmer la validation"}
                        </button>
                        <button
                          type="button"
                          disabled={statutEnvoi}
                          onClick={() => setConfirmerValidation(false)}
                          className={`${styles.btnSecondary} ${styles.btnSmall}`}
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  )}
                  {erreurStatut && (
                    <p role="alert" className={styles.errorText} style={{ marginTop: 6 }}>
                      {erreurStatut}
                    </p>
                  )}
                </section>

                <section aria-labelledby="doc-observations-titre">
                  <h2 id="doc-observations-titre" className={styles.sectionTitle}>
                    Observations de relecture
                  </h2>
                  <p className={styles.hintText}>
                    Les observations sont enregistrées sur le document et notifiées au doctorant, qui
                    peut y répondre en déposant une nouvelle version.
                  </p>
                  {courant.commentaires.length === 0 ? (
                    <p className={styles.hintText} style={{ marginTop: 6 }}>
                      Aucune observation pour le moment.
                    </p>
                  ) : (
                    <ul className={styles.jalonsList} style={{ marginTop: 6 }}>
                      {courant.commentaires.map((c) => (
                        <li key={c.id} className={styles.docCommentaire}>
                          <p className={styles.docCommentaireMeta}>
                            {c.auteur} · {c.date_label}
                          </p>
                          <p className={styles.docCommentaireTexte}>{c.texte}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form onSubmit={(e) => void ajouterObservation(e)} noValidate className={styles.docForm}>
                    <label htmlFor="encadrement-doc-observation" className={styles.s3Label}>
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
                      className={`${styles.textarea} ${commentError ? styles.inputError : ""}`}
                    />
                    {commentError && (
                      <p id="encadrement-doc-observation-erreur" role="alert" className={styles.errorText}>
                        {commentError}
                      </p>
                    )}
                    <div className={styles.docFormActions}>
                      <button type="submit" disabled={envoi} className={`${styles.btnPrimary} ${styles.btnSmall}`}>
                        {envoi ? "Enregistrement…" : "Enregistrer l'observation"}
                      </button>
                    </div>
                  </form>
                </section>

                <p className={styles.hintText}>
                  « Écrire à {encadre.prenom} » ouvre un nouveau message adressé à {nomComplet} avec la
                  version courante du document en pièce jointe.
                </p>
              </>
            )}
          </div>
        </div>

        {onglet === "document" && (
          <div className={`${styles.actionBar} ${styles.actionBarSingle}`}>
            <Link href={lecteurBase} className={styles.btnPrimary}>
              Ouvrir dans le lecteur
            </Link>
          </div>
        )}
        {onglet === "versions" && (
          <div className={`${styles.actionBar} ${styles.actionBarSingle}`}>
            <button type="button" onClick={() => setUpload(true)} className={styles.btnSecondary}>
              Déposer une nouvelle version
            </button>
          </div>
        )}
        {onglet === "echanges" && (
          <div className={`${styles.actionBar} ${styles.actionBarSingle}`}>
            <Link
              href={lienReponse}
              className={styles.btnPrimary}
              aria-label={`Écrire à ${nomComplet} avec le document joint`}
            >
              Écrire à {encadre.prenom}
            </Link>
          </div>
        )}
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
