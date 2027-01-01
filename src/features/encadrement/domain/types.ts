/**
 * Espace d'encadrement & messagerie — types partagés (client + serveur).
 * Une seule table de correspondance pour les niveaux : aucun « si doctorat »
 * dispersé dans les composants. Les libellés et jalons viennent de l'API.
 */

export type NiveauEncadrement = "licence" | "master" | "doctorat";

export type NiveauReferentiel = {
  id: NiveauEncadrement;
  libelle: string;
  libelle_sujet: string;
  jalons_types: string[];
};

export const NIVEAUX: readonly NiveauReferentiel[] = [
  {
    id: "licence",
    libelle: "Licence",
    libelle_sujet: "Projet de fin d'études",
    jalons_types: ["Proposition de sujet", "Rapport intermédiaire", "Dépôt et soutenance"],
  },
  {
    id: "master",
    libelle: "Master",
    libelle_sujet: "Mémoire",
    jalons_types: ["Proposition de sujet", "Rapport intermédiaire", "Dépôt et soutenance"],
  },
  {
    id: "doctorat",
    libelle: "Doctorat",
    libelle_sujet: "Thèse",
    jalons_types: ["Rapport annuel", "Comité de suivi", "Pré-soutenance", "Soutenance"],
  },
];

export function niveauReferentiel(niveau: string): NiveauReferentiel {
  const trouve = NIVEAUX.find((n) => n.id === niveau.toLowerCase());
  if (trouve) return trouve;
  const propre = niveau.trim();
  return {
    id: (propre.toLowerCase() || "licence") as NiveauEncadrement,
    libelle: propre ? propre.charAt(0).toUpperCase() + propre.slice(1) : "Niveau",
    libelle_sujet: "Travail",
    jalons_types: [],
  };
}

/** Étiquette de niveau : « Doctorat · D2 ». */
export function levelTag(niveau: string, annee: string): string {
  const libelle = niveauReferentiel(niveau).libelle;
  return annee ? `${libelle} · ${annee}` : libelle;
}

/** Sous-titre court : « Doctorat D2 » (sans le point médian), pour S2/S3. */
export function niveauAnneeCourt(niveau: string, annee: string): string {
  const libelle = niveauReferentiel(niveau).libelle;
  return annee ? `${libelle} ${annee}` : libelle;
}

export const STATUTS_ENCADREMENT: Record<string, string> = {
  en_cours: "En cours",
  rapport_a_relire: "Rapport à relire",
  sujet_a_valider: "Sujet à valider",
  soutenance_prevue: "Soutenance prévue",
};

/** Un statut inconnu fourni par le central s'affiche tel quel (puce neutre). */
export function statutLabel(statut: string): string {
  const connu = STATUTS_ENCADREMENT[statut];
  if (connu) return connu;
  const texte = statut.replace(/[_-]+/g, " ").trim();
  return texte ? texte.charAt(0).toUpperCase() + texte.slice(1) : "Statut";
}

export function statutConnu(statut: string): boolean {
  return statut in STATUTS_ENCADREMENT;
}

export type StatutReunion = "proposee" | "confirmee" | "refusee" | "annulee";

export const STATUTS_REUNION: Record<string, string> = {
  proposee: "En attente",
  confirmee: "Confirmée",
  refusee: "Refusée",
  annulee: "Annulée",
};

export function statutReunionLabel(statut: string): string {
  return STATUTS_REUNION[statut] ?? statut;
}

export type StatutDocument = "a_relire" | "commente" | "valide";

export const STATUTS_DOCUMENT: Record<string, string> = {
  a_relire: "À relire",
  commente: "Commenté",
  valide: "Validé",
};

export function statutDocumentLabel(statut: string): string {
  return STATUTS_DOCUMENT[statut] ?? statut;
}

export function initialesDe(prenom: string, nom: string): string {
  const p = prenom.trim().charAt(0);
  const n = nom.trim().charAt(0);
  return `${p}${n}`.toUpperCase() || "?";
}

export function nomComplet(prenom: string, nom: string): string {
  return `${prenom} ${nom}`.trim();
}

/** Pastille de non-lus : 1-9 le nombre, 10+ « 9+ ». */
export function badgeUnread(n: number): string {
  return n >= 10 ? "9+" : String(Math.max(0, n));
}

export function libelleNonLus(n: number): string {
  if (n <= 0) return "";
  return `${n} non lu${n > 1 ? "s" : ""}`;
}

export function libelleNonLusLong(n: number): string {
  return n >= 99 ? "99+" : String(n);
}

export function formatTaille(taille: number): string {
  if (!Number.isFinite(taille) || taille <= 0) return "0 o";
  if (taille < 1024) return `${Math.round(taille)} o`;
  if (taille < 1024 * 1024) return `${(taille / 1024).toFixed(taille < 10240 ? 1 : 0)} Ko`;
  return `${(taille / (1024 * 1024)).toFixed(1)} Mo`;
}

export function typeFichierLisible(nom: string, mime?: string | null): string {
  const ext = nom.includes(".") ? nom.split(".").pop()?.toUpperCase() ?? "" : "";
  if (ext) return ext;
  if (mime?.includes("pdf")) return "PDF";
  return "Fichier";
}

// ---------------------------------------------------------------------------
// Vues échangées entre serveur et client (API /api/v1).
// ---------------------------------------------------------------------------

export type EncadreIdentite = {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  initiales: string;
};

export type EncadreCardView = {
  id: string;
  encadre: EncadreIdentite;
  niveau: string;
  annee: string;
  libelle_sujet: string;
  sujet: string;
  statut: string;
  statut_label: string;
  non_lus: number;
  prochaine_reunion: string | null;
  prochaine_reunion_label: string | null;
  prochaine_reunion_statut: string | null;
  activite_le: string;
  /// Rôle de l'enseignant connecté sur cet encadrement.
  mon_role: "directeur" | "co_encadrant";
};

export type EncadrementListResponse = {
  donnees: EncadreCardView[];
  pagination: { page: number; taille: number; total: number; suivant: string | null };
};

export type JalonView = {
  id: string;
  intitule: string;
  echeance: string | null;
  echeance_label: string;
  fait: boolean;
};

export type EncadrementDetailView = {
  id: string;
  encadre: EncadreIdentite;
  faculte: string | null;
  departement: string | null;
  niveau: string;
  annee: string;
  libelle_sujet: string;
  sujet: string;
  statut: string;
  statut_label: string;
  co_encadrants: { id: string; nom: string }[];
  mon_role: "directeur" | "co_encadrant";
  prochaine_reunion: string | null;
  prochaine_reunion_label: string | null;
  prochaine_reunion_statut: string | null;
  non_lus: number;
  conversation_id: string | null;
  jalons: JalonView[];
  jalons_total: number;
  invitations: { id: string; date: string; debut: string; fin: string; libelle: string }[];
};

export type ReunionView = {
  id: string;
  encadrement_id: string;
  date: string;
  debut: string;
  fin: string;
  lieu: { type: "salle" | "visio"; libelle: string };
  ordre_du_jour: string;
  statut: string;
  statut_label: string;
  motif_annulation: string | null;
  participants: string[];
  cree_le: string;
};

export type PieceJointeView = {
  id: string;
  nom: string;
  type: string;
  taille: number;
  version: string | null;
};

export type MessageView = {
  id: string;
  conversation_id: string;
  auteur: { id: string | null; role: string };
  texte: string;
  pieces_jointes: PieceJointeView[];
  cree_le: string;
  statut: "envoye" | "distribue" | "lu";
  /** Clé d'idempotence renvoyée à l'auteur pour réconcilier l'envoi optimiste. */
  idempotency_key?: string | null;
};

export type ConversationSummary = {
  id: string;
  type: "encadre" | "administration";
  interlocuteur: {
    id: string;
    nom: string;
    initiales: string;
    sous_titre: string;
  };
  encadrement_id: string | null;
  dernier_message: {
    texte: string;
    cree_le: string;
    auteur_role: string;
  } | null;
  heure_label: string;
  non_lus: number;
  activite_le: string;
};

export type ConversationListResponse = {
  donnees: ConversationSummary[];
  total_non_lus: number;
};

export type ConversationDetailView = {
  conversation: ConversationSummary;
  niveau_label: string | null;
  encadrement_id: string | null;
  messages: MessageView[];
  pagination: { avant: string | null; total: number; suivant: string | null };
};

export type InterlocuteursResponse = {
  encadres: {
    id: string;
    nom: string;
    prenom: string;
    matricule: string;
    initiales: string;
    niveau_label: string;
    conversation_id: string | null;
  }[];
  administration: { id: string; nom: string; initiales: string; sous_titre: string }[];
};

export type TeacherNotificationType =
  | "MESSAGE"
  | "REUNION"
  | "DOCUMENT"
  | "JALON"
  | "ENCADREMENT"
  | "GENERAL";

export type TeacherNotificationView = {
  id: string;
  type: TeacherNotificationType;
  title: string;
  body: string;
  href: string | null;
  important: boolean;
  read: boolean;
  createdAt: string;
};

export type DocumentVersionView = {
  id: string;
  numero: number;
  libelle: string;
  nom_fichier: string;
  type: string;
  taille: number;
  note_version: string | null;
  depose_par: string;
  cree_le: string;
  date_label: string;
};

export type DocumentCommentaireView = {
  id: string;
  auteur: string;
  auteur_role: string;
  texte: string;
  cree_le: string;
  date_label: string;
};

export type EncadrementDocumentView = {
  id: string;
  dossier_id: string;
  nom: string;
  type: string;
  statut: StatutDocument;
  statut_label: string;
  version_courante: number;
  note_version: string | null;
  cree_le: string;
  date_label: string;
  versions: DocumentVersionView[];
  commentaires: DocumentCommentaireView[];
  /** Vrai si l'élément appartient à l'utilisateur connecté (doctorant). */
  owned?: boolean;
};

export type EncadrementDossierView = {
  id: string;
  nom: string;
  nombre_documents: number;
  documents: EncadrementDocumentView[];
  /** Vrai si le dossier a été créé par l'utilisateur connecté (doctorant). */
  owned?: boolean;
};

export type EncadrementDocumentsView = {
  encadrement: { id: string; encadre: EncadreIdentite; niveau: string; annee: string; mon_role?: "directeur" | "co_encadrant" };
  dossiers: EncadrementDossierView[];
  dossier_courant: string | null;
  dossier_manquant: boolean;
};

/** Erreur API au format du prompt : { erreur: { code, message, details } }. */
export type ApiErreur = {
  erreur: { code: string; message: string; details?: Record<string, unknown> };
};
