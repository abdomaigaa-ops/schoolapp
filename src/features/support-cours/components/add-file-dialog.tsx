"use client";

import { useEffect, useRef, useState } from "react";
import { SUPPORT_MAX_UPLOAD_BYTES, formatTailleFichier } from "../domain/rules";
import { IconeFichier } from "./icone-fichier";
import { ModalShell } from "./dialogs";

type Phase = "choose" | "uploading" | "interrupted";

export function AddFileDialog({
  courseId,
  parentId,
  destination,
  onCancel,
  onUploaded,
  uploadUrl = "/api/enseignant/support-de-cours/fichiers",
}: {
  courseId: string;
  parentId: string | null;
  destination: string;
  onCancel: () => void;
  onUploaded: () => void;
  uploadUrl?: string;
}) {
  const [phase, setPhase] = useState<Phase>("choose");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const monteRef = useRef(true);

  useEffect(() => {
    monteRef.current = true;
    return () => {
      monteRef.current = false;
      xhrRef.current?.abort();
      xhrRef.current = null;
    };
  }, []);

  const demarrerEnvoi = (fichier: File) => {
    if (fichier.size > SUPPORT_MAX_UPLOAD_BYTES) {
      setError(`Le fichier dépasse ${formatTailleFichier(SUPPORT_MAX_UPLOAD_BYTES)}.`);
      setPhase("choose");
      return;
    }
    setError(null);
    setProgress(0);
    setPhase("uploading");

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", uploadUrl);
    xhr.upload.onprogress = (event) => {
      if (!monteRef.current) return;
      if (event.lengthComputable && event.total > 0) {
        setProgress(Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100))));
      }
    };
    xhr.onload = () => {
      if (!monteRef.current) return;
      xhrRef.current = null;
      if (xhr.status >= 200 && xhr.status < 300) {
        setProgress(100);
        onUploaded();
        return;
      }
      let detail =
        xhr.status === 401
          ? "Votre session a expiré. Reconnectez-vous."
          : xhr.status >= 500
            ? "Le service est momentanément indisponible. Réessayez."
            : "L'envoi a échoué. Réessayez.";
      try {
        const data: unknown = JSON.parse(xhr.responseText);
        if (data && typeof data === "object" && typeof (data as { detail?: unknown }).detail === "string") {
          detail = (data as { detail: string }).detail;
        }
      } catch {
        // Réponse non JSON : message générique.
      }
      setError(detail);
      setPhase("interrupted");
    };
    xhr.onerror = () => {
      if (!monteRef.current) return;
      xhrRef.current = null;
      setError(`« ${fichier.name} » n'a pas été ajouté. Problème de connexion. Vérifiez votre réseau puis réessayez.`);
      setPhase("interrupted");
    };
    xhr.onabort = () => {
      xhrRef.current = null;
    };

    const form = new FormData();
    form.append("courseId", courseId);
    if (parentId) form.append("parentId", parentId);
    form.append("fichier", fichier, fichier.name);
    xhr.send(form);
  };

  const annulerEnvoi = () => {
    xhrRef.current?.abort();
    xhrRef.current = null;
    onCancel();
  };

  const choisir = (event: React.ChangeEvent<HTMLInputElement>) => {
    const choisi = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!choisi) return;
    setFile(choisi);
    setError(null);
    setPhase("choose");
  };

  const occupe = phase === "uploading";

  return (
    <ModalShell
      titleId="support-upload-titre"
      onClose={occupe ? () => undefined : onCancel}
      busy={occupe}
      maxWidthClass="md:max-w-[520px]"
    >
      {phase === "uploading" ? (
        <div>
          <h2 id="support-upload-titre" className="text-[1.125rem] font-bold text-[#16202b]">
            Envoi du fichier
          </h2>
          <p className="mt-2 break-words text-sm font-bold text-[#16202b]">{file?.name}</p>
          <p className="mt-0.5 break-words text-sm text-[#4b5c70]">
            Vers {destination} · {progress} %
          </p>
          <div
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#d7e2ef]"
            role="progressbar"
            aria-label="Progression de l'envoi"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="h-full rounded-full bg-[#1B4B89] transition-[width] duration-150" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-3 text-sm text-[#4b5c70]">Gardez cet écran ouvert.</p>
          <div className="mt-4 flex md:justify-end">
            <button
              type="button"
              onClick={annulerEnvoi}
              className="min-h-11 w-full rounded-lg px-4 text-sm font-semibold text-[#1B4B89] hover:bg-[#f0f4f8] md:w-auto"
            >
              Annuler l&apos;envoi
            </button>
          </div>
        </div>
      ) : phase === "interrupted" ? (
        <div>
          <h2 id="support-upload-titre" className="text-[1.125rem] font-bold text-[#16202b]">
            Envoi interrompu
          </h2>
          <p role="alert" className="mt-2 break-words text-sm leading-relaxed text-[#26313d]">
            {error}
          </p>
          <div className="mt-5 flex flex-col gap-2 md:flex-row md:justify-end">
            <button
              type="button"
              data-autofocus
              disabled={!file}
              onClick={() => file && demarrerEnvoi(file)}
              className="order-1 min-h-12 w-full rounded-lg bg-[#1B4B89] px-4 text-sm font-semibold text-white hover:bg-[#153c70] disabled:opacity-60 md:order-2 md:min-h-11 md:w-auto"
            >
              Réessayer
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="order-2 min-h-12 w-full rounded-lg border border-transparent text-sm font-semibold text-[#1B4B89] hover:bg-[#f0f4f8] md:order-1 md:min-h-11 md:w-auto md:border-[#cfd8e3] md:bg-white md:px-4"
            >
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h2 id="support-upload-titre" className="text-[1.125rem] font-bold text-[#16202b]">
            Ajouter un fichier
          </h2>
          <div className="mt-3 border-b border-[#e3e8ef] pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5f7083]">Destination</p>
            <p className="break-words text-sm font-semibold text-[#26313d]">{destination}</p>
          </div>

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            aria-label="Choisir un fichier"
            onChange={choisir}
          />
          {!file ? (
            <button
              type="button"
              data-autofocus
              onClick={() => inputRef.current?.click()}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#cfd8e3] bg-white px-4 text-sm font-semibold text-[#1B4B89] hover:bg-[#f5f8fc]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 16V4M7 9l5-5 5 5" />
                <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
              </svg>
              Choisir un fichier
            </button>
          ) : (
            <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#dbe4ef] bg-[#EEF1F6] px-3 py-3">
              <IconeFichier nom={file.name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-[#16202b]">{file.name}</p>
                <p className="text-xs text-[#5f7083]">{formatTailleFichier(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-semibold text-[#1B4B89] hover:bg-white"
              >
                Changer
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 break-words text-center text-[13px] leading-snug text-[#B42318]">
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-col gap-2 md:flex-row md:justify-end">
            <button
              type="button"
              disabled={!file}
              onClick={() => file && demarrerEnvoi(file)}
              className="order-1 min-h-12 w-full rounded-lg bg-[#1B4B89] px-4 text-sm font-semibold text-white hover:bg-[#153c70] disabled:cursor-not-allowed disabled:bg-[#94a3b3] md:order-2 md:min-h-11 md:w-auto"
            >
              Envoyer
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="order-2 min-h-12 w-full rounded-lg border border-transparent text-sm font-semibold text-[#1B4B89] hover:bg-[#f0f4f8] md:order-1 md:min-h-11 md:w-auto md:border-[#cfd8e3] md:bg-white md:px-4"
            >
              Annuler
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
