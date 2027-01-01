/**
 * Couche d'accès typée à l'API du module (/api/v1).
 * Toutes les réponses d'erreur sont au format { erreur: { code, message, details } }.
 * L'API est servie localement (mêmes routes que celles du système central) ;
 * changer API_BASE permet de brancher un central réel sans toucher aux écrans.
 */

import type {
  EncadrementDetailView,
  EncadrementDocumentsView,
  EncadrementDocumentView,
  EncadrementListResponse,
  PieceJointeView,
  ReunionView,
  TeacherNotificationView,
} from "../domain/types";
import type {
  MailBrouillonsResponse,
  MailComposeView,
  MailCorrespondantsResponse,
  MailCounters,
  MailDirectoryResponse,
  MailDossierId,
  MailFiltre,
  MailLibelleId,
  MailListResponse,
  MailMessagesResponse,
  MailMode,
  MailThreadView,
} from "../domain/mail";

export const API_BASE = "/api/v1";

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; code: string; message: string; details?: Record<string, unknown> };

type ErrBody = { erreur?: { code?: unknown; message?: unknown; details?: unknown } };

export async function appelApi<T>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const headers = new Headers(init.headers);
    if (typeof init.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: "no-store" });
    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      // Corps vide ou non JSON.
    }
    if (response.ok) return { ok: true, status: response.status, data: data as T };
    const err = (data as ErrBody | null)?.erreur;
    return {
      ok: false,
      status: response.status,
      code: typeof err?.code === "string" ? err.code : "ERREUR",
      message:
        typeof err?.message === "string"
          ? err.message
          : "L'opération n'a pas pu être terminée. Réessayez.",
      details:
        err?.details && typeof err.details === "object"
          ? (err.details as Record<string, unknown>)
          : undefined,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      code: "RESEAU",
      message: "La connexion a été perdue. Réessayez.",
    };
  }
}

/** Envoi multipart avec barre de progression (XHR) ; annulable en supprimant l'appelant. */
export function envoyerMultipart<T>(
  path: string,
  form: FormData,
  onProgress?: (pourcent: number) => void,
): Promise<ApiResult<T>> {
  return new Promise((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE}${path}`);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
      xhr.onload = () => {
        let data: unknown = null;
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          // Réponse non JSON.
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve({ ok: true, status: xhr.status, data: data as T });
          return;
        }
        const err = (data as ErrBody | null)?.erreur;
        resolve({
          ok: false,
          status: xhr.status,
          code: typeof err?.code === "string" ? err.code : "ERREUR",
          message:
            typeof err?.message === "string"
              ? err.message
              : "L'envoi a échoué. Réessayez.",
          details:
            err?.details && typeof err.details === "object"
              ? (err.details as Record<string, unknown>)
              : undefined,
        });
      };
      xhr.onerror = () => {
        resolve({
          ok: false,
          status: 0,
          code: "RESEAU",
          message: "La connexion a été perdue. Réessayez.",
        });
      };
      xhr.onabort = () => {
        resolve({ ok: false, status: 0, code: "ANNULE", message: "Envoi annulé." });
      };
      xhr.send(form);
    } catch {
      resolve({ ok: false, status: 0, code: "RESEAU", message: "L'envoi a échoué. Réessayez." });
    }
  });
}

export const api = {
  // ---- Encadrements ----
  encadrements(params: { niveau?: string; q?: string; statut?: string; page?: number; taille?: number }) {
    const p = new URLSearchParams();
    if (params.niveau && params.niveau !== "tous") p.set("niveau", params.niveau);
    if (params.q) p.set("q", params.q);
    if (params.statut) p.set("statut", params.statut);
    if (params.page) p.set("page", String(params.page));
    if (params.taille) p.set("taille", String(params.taille));
    const qs = p.toString();
    return appelApi<EncadrementListResponse>(`/enseignant/encadrements${qs ? `?${qs}` : ""}`);
  },
  encadrement(id: string) {
    return appelApi<EncadrementDetailView>(`/encadrements/${encodeURIComponent(id)}`);
  },
  creerReunion(encadrementId: string, body: Record<string, unknown>, idempotencyKey: string) {
    return appelApi<ReunionView>(`/encadrements/${encodeURIComponent(encadrementId)}/reunions`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(body),
    });
  },
  repondreInvitation(reunionId: string, reponse: "confirmee" | "refusee") {
    return appelApi<ReunionView>(`/reunions/${encodeURIComponent(reunionId)}`, {
      method: "PATCH",
      body: JSON.stringify({ reponse }),
    });
  },
  salles(date: string, debut: string, fin: string) {
    return appelApi<{ donnees: { libelle: string; type: "salle" | "visio"; disponible: boolean }[] }>(
      `/salles/disponibilites?date=${encodeURIComponent(date)}&debut=${encodeURIComponent(debut)}&fin=${encodeURIComponent(fin)}`,
    );
  },

  // ---- Messagerie (courrier institutionnel) ----
  fils(params: MailListParams = {}) {
    const p = new URLSearchParams();
    if (params.libelle) p.set("libelle", params.libelle);
    else if (params.dossier && params.dossier !== "reception") p.set("dossier", params.dossier);
    if (params.filtre) p.set("filtre", params.filtre);
    if (params.q) p.set("q", params.q);
    if (params.encadrement) p.set("encadrement", params.encadrement);
    if (params.correspondant) p.set("correspondant", params.correspondant);
    if (params.curseur) p.set("curseur", params.curseur);
    if (params.limite) p.set("limite", String(params.limite));
    const qs = p.toString();
    return appelApi<MailListResponse>(`/messages/fils${qs ? `?${qs}` : ""}`);
  },
  correspondants(params: MailListParams = {}) {
    const p = new URLSearchParams();
    if (params.libelle) p.set("libelle", params.libelle);
    else if (params.dossier && params.dossier !== "reception") p.set("dossier", params.dossier);
    if (params.filtre) p.set("filtre", params.filtre);
    if (params.q) p.set("q", params.q);
    if (params.encadrement) p.set("encadrement", params.encadrement);
    if (params.curseur) p.set("curseur", params.curseur);
    if (params.limite) p.set("limite", String(params.limite));
    const qs = p.toString();
    return appelApi<MailCorrespondantsResponse>(`/messages/correspondants${qs ? `?${qs}` : ""}`);
  },
  /** Messages échangés avec un correspondant ; `curseur` = dernier id reçu pour la page suivante. */
  messagesCorrespondant(correspondantId: string, params: MailListParams = {}) {
    const p = new URLSearchParams();
    if (params.libelle) p.set("libelle", params.libelle);
    else if (params.dossier && params.dossier !== "reception") p.set("dossier", params.dossier);
    if (params.filtre) p.set("filtre", params.filtre);
    if (params.q) p.set("q", params.q);
    if (params.curseur) p.set("curseur", params.curseur);
    if (params.limite) p.set("limite", String(params.limite));
    const qs = p.toString();
    return appelApi<MailMessagesResponse>(
      `/messages/correspondants/${encodeURIComponent(correspondantId)}/messages${qs ? `?${qs}` : ""}`,
    );
  },
  fil(id: string, params: MailListParams = {}) {
    const p = new URLSearchParams();
    if (params.libelle) p.set("libelle", params.libelle);
    else if (params.dossier && params.dossier !== "reception") p.set("dossier", params.dossier);
    if (params.filtre) p.set("filtre", params.filtre);
    if (params.q) p.set("q", params.q);
    if (params.encadrement) p.set("encadrement", params.encadrement);
    const qs = p.toString();
    return appelApi<MailThreadView>(`/messages/fils/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`);
  },
  envoyerMail(body: MailEnvoiBody, idempotencyKey: string) {
    return appelApi<MailThreadView>("/messages", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(body),
    });
  },
  repondreFil(filId: string, body: MailEnvoiBody, idempotencyKey: string) {
    return appelApi<MailThreadView>(`/messages/fils/${encodeURIComponent(filId)}/reponses`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(body),
    });
  },
  actionFil(filId: string, action: MailAction) {
    const base = `/messages/fils/${encodeURIComponent(filId)}`;
    switch (action) {
      case "lu":
        return appelApi<{ total_non_lus: number }>(`${base}/lu`, { method: "POST" });
      case "non_lu":
        return appelApi<{ total_non_lus: number }>(`${base}/non-lu`, { method: "POST" });
      case "suivi":
        return appelApi<{ total_non_lus: number }>(`${base}/suivi`, {
          method: "POST",
          body: JSON.stringify({ suivi: true }),
        });
      case "non_suivi":
        return appelApi<{ total_non_lus: number }>(`${base}/suivi`, {
          method: "POST",
          body: JSON.stringify({ suivi: false }),
        });
      case "archive":
        return appelApi<{ total_non_lus: number }>(`${base}/archive`, {
          method: "POST",
          body: JSON.stringify({ archive: true }),
        });
      case "desarchiver":
        return appelApi<{ total_non_lus: number }>(`${base}/archive`, {
          method: "POST",
          body: JSON.stringify({ archive: false }),
        });
      case "corbeille":
        return appelApi<{ total_non_lus: number }>(`${base}/corbeille`, { method: "POST" });
      case "restaurer":
        return appelApi<{ total_non_lus: number }>(`${base}/corbeille`, {
          method: "POST",
          body: JSON.stringify({ restaurer: true }),
        });
      case "supprimer":
        return appelApi<{ total_non_lus: number }>(`${base}/corbeille`, { method: "DELETE" });
    }
  },
  dossiers() {
    return appelApi<MailCounters>("/messages/dossiers");
  },
  brouillons() {
    return appelApi<MailBrouillonsResponse>("/messages/brouillons");
  },
  brouillon(id: string) {
    return appelApi<MailComposeView>(`/messages/brouillons/${encodeURIComponent(id)}`);
  },
  enregistrerBrouillon(id: string, body: MailBrouillonBody) {
    return appelApi<MailComposeView>(`/messages/brouillons/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  supprimerBrouillon(id: string) {
    return appelApi<null>(`/messages/brouillons/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  restaurerBrouillon(id: string) {
    return appelApi<null>(`/messages/brouillons/${encodeURIComponent(id)}/restaurer`, {
      method: "POST",
    });
  },
  supprimerBrouillons(body: { vides?: boolean; ids?: string[] }) {
    return appelApi<{ supprimes: number }>("/messages/brouillons/suppression", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  programmerEnvoi(body: MailEnvoiBody & { envoyer_le: string; fil_id?: string | null }) {
    return appelApi<{ id: string; envoyer_le: string }>("/messages/envois-programmes", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  televerserFichier(file: File, onProgress?: (p: number) => void) {
    const form = new FormData();
    form.set("fichier", file);
    return envoyerMultipart<PieceJointeView>("/fichiers", form, onProgress);
  },
  interlocuteurs(q?: string) {
    const qs = q ? `?q=${encodeURIComponent(q)}` : "";
    return appelApi<MailDirectoryResponse>(`/annuaire/interlocuteurs${qs}`);
  },

  // ---- Documents ----
  documentsView(encadrementId: string) {
    return appelApi<EncadrementDocumentsView>(`/encadrements/${encodeURIComponent(encadrementId)}/dossiers`);
  },
  creerDossier(encadrementId: string, nom: string) {
    return appelApi<{ id: string; nom: string }>(`/encadrements/${encodeURIComponent(encadrementId)}/dossiers`, {
      method: "POST",
      body: JSON.stringify({ nom }),
    });
  },
  renommerDossier(encadrementId: string, dossierId: string, nom: string) {
    return appelApi<{ id: string; nom: string }>(
      `/encadrements/${encodeURIComponent(encadrementId)}/dossiers/${encodeURIComponent(dossierId)}`,
      { method: "PATCH", body: JSON.stringify({ nom }) },
    );
  },
  supprimerDossier(encadrementId: string, dossierId: string) {
    return appelApi<{ id: string }>(
      `/encadrements/${encodeURIComponent(encadrementId)}/dossiers/${encodeURIComponent(dossierId)}`,
      { method: "DELETE" },
    );
  },
  renommerDocument(docId: string, nom: string) {
    return appelApi<EncadrementDocumentView>(`/documents/${encodeURIComponent(docId)}`, {
      method: "PATCH",
      body: JSON.stringify({ nom }),
    });
  },
  supprimerDocument(docId: string) {
    return appelApi<{ id: string }>(`/documents/${encodeURIComponent(docId)}`, { method: "DELETE" });
  },
  deposerDocument(
    dossierId: string,
    form: FormData,
    onProgress?: (p: number) => void,
  ) {
    return envoyerMultipart<EncadrementDocumentView>(
      `/dossiers/${encodeURIComponent(dossierId)}/documents`,
      form,
      onProgress,
    );
  },
  changerStatutDocument(docId: string, statut: string) {
    return appelApi<EncadrementDocumentView>(`/documents/${encodeURIComponent(docId)}`, {
      method: "PATCH",
      body: JSON.stringify({ statut }),
    });
  },
  commenterDocument(docId: string, texte: string) {
    return appelApi<EncadrementDocumentView>(`/documents/${encodeURIComponent(docId)}/commentaires`, {
      method: "POST",
      body: JSON.stringify({ texte }),
    });
  },

  // ---- Notifications enseignant ----
  notificationsTeacher() {
    return appelApi<{
      donnees: TeacherNotificationView[];
      pagination: { total: number; non_lues: number };
    }>("/notifications");
  },
  marquerNotificationLue(id: string) {
    return appelApi<{ unread: number }>(`/notifications/${encodeURIComponent(id)}/lue`, { method: "POST" });
  },
  toutMarquerLues() {
    return appelApi<{ ids: string[]; unread: number }>("/notifications/lu", { method: "POST" });
  },
  restaurerNotifications(ids: string[]) {
    return appelApi<{ unread: number }>("/notifications/restaurer", {
      method: "POST",
      body: JSON.stringify({ ids }),
    });
  },
};

export type MailListParams = {
  dossier?: MailDossierId | null;
  libelle?: MailLibelleId | null;
  filtre?: MailFiltre | null;
  q?: string;
  encadrement?: string | null;
  correspondant?: string | null;
  curseur?: string | null;
  limite?: number;
};

export type MailAction =
  | "lu"
  | "non_lu"
  | "suivi"
  | "non_suivi"
  | "archive"
  | "desarchiver"
  | "corbeille"
  | "restaurer"
  | "supprimer";

export type MailEnvoiBody = {
  mode?: MailMode;
  a?: (string | { id: string; nom: string; initiales?: string; role?: string })[];
  cc?: (string | { id: string; nom: string; initiales?: string; role?: string })[];
  cci?: (string | { id: string; nom: string; initiales?: string; role?: string })[];
  objet?: string;
  corps_html?: string;
  pieces_jointes?: string[];
};

export type MailBrouillonBody = {
  fil_id?: string | null;
  mode?: MailMode;
  a?: { id: string; nom: string; initiales?: string; role?: string }[];
  cc?: { id: string; nom: string; initiales?: string; role?: string }[];
  cci?: { id: string; nom: string; initiales?: string; role?: string }[];
  objet?: string;
  corps_html?: string;
  pieces_jointes?: string[];
};
