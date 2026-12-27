// Moteur pur de synchronisation (logique, sans base ni réseau).
//
// Couvre les règles métier testables sans PostgreSQL :
//  - entrant : identifiant central, version, date ; import sans doublon ;
//  - annulations et ordre d'arrivée (version obsolète ignorée) ;
//  - journal : qui, quand, ancienne et nouvelle valeur ;
//  - file sortante en mémoire : accusé de réception, reprise, déduplication ;
//  - conflit concurrent : pas d'écrasement silencieux.
//
// L'intégration base de données et API HTTP (5.1, 6.1) reste à brancher ;
// ce module est la logique pure réutilisable et testée.

export type OperationSync = "creer" | "mettre_a_jour" | "annuler";

export type EvenementEntrant = {
  idEvenement: string;
  entite: string;
  idCentral: string;
  version: number;
  date: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  auteur?: string;
  annule?: boolean;
};

export type EntreeJournal = {
  idEvenement: string;
  operation: OperationSync;
  auteur?: string;
  dateReception: string;
  ancien: Record<string, unknown> | null;
  nouveau: Record<string, unknown> | null;
  statut: "applique" | "doublon" | "obsolete" | "annulation" | "conflit";
};

export type EntiteLocale = {
  idCentral: string;
  entite: string;
  version: number;
  date: string;
  annule: boolean;
  valeurs: Record<string, unknown>;
  historique: EntreeJournal[];
};

export type ResultatApplication = {
  statut: "applique" | "doublon" | "obsolete" | "annulation" | "conflit";
  entite: EntiteLocale;
  conflit?: {
    versionLocale: number;
    versionEntrante: number;
    valeursLocale: Record<string, unknown>;
    valeursEntrante: Record<string, unknown>;
  };
};

export function appliquerEvenement(
  entite: EntiteLocale | null,
  evenement: EvenementEntrant,
  maintenant: string,
): ResultatApplication {
  // Entité nouvelle.
  if (!entite) {
    const nouvelle: EntiteLocale = {
      idCentral: evenement.idCentral,
      entite: evenement.entite,
      version: evenement.version,
      date: evenement.date,
      annule: evenement.annule === true || evenement.operation === "annuler",
      valeurs: { ...evenement.donnees },
      historique: [
        {
          idEvenement: evenement.idEvenement,
          operation: evenement.operation,
          auteur: evenement.auteur,
          dateReception: maintenant,
          ancien: null,
          nouveau: { ...evenement.donnees },
          statut: evenement.operation === "annuler" ? "annulation" : "applique",
        },
      ],
    };
    return {
      statut: evenement.operation === "annuler" ? "annulation" : "applique",
      entite: nouvelle,
    };
  }

  // Doublon : même événement déjà traité.
  if (entite.historique.some((h) => h.idEvenement === evenement.idEvenement)) {
    return { statut: "doublon", entite };
  }

  // Version obsolète : on n'écrase pas une version plus récente.
  if (evenement.version < entite.version) {
    const journal: EntreeJournal = {
      idEvenement: evenement.idEvenement,
      operation: evenement.operation,
      auteur: evenement.auteur,
      dateReception: maintenant,
      ancien: { ...entite.valeurs },
      nouveau: { ...evenement.donnees },
      statut: "obsolete",
    };
    return {
      statut: "obsolete",
      entite: { ...entite, historique: [...entite.historique, journal] },
    };
  }

  // Même version mais données différentes : conflit concurrent, pas d'écrasement.
  if (evenement.version === entite.version) {
    const memeDonnees =
      JSON.stringify(entite.valeurs) === JSON.stringify(evenement.donnees) &&
      entite.annule === (evenement.annule === true || evenement.operation === "annuler");
    if (!memeDonnees) {
      const journal: EntreeJournal = {
        idEvenement: evenement.idEvenement,
        operation: evenement.operation,
        auteur: evenement.auteur,
        dateReception: maintenant,
        ancien: { ...entite.valeurs },
        nouveau: { ...evenement.donnees },
        statut: "conflit",
      };
      return {
        statut: "conflit",
        entite: { ...entite, historique: [...entite.historique, journal] },
        conflit: {
          versionLocale: entite.version,
          versionEntrante: evenement.version,
          valeursLocale: { ...entite.valeurs },
          valeursEntrante: { ...evenement.donnees },
        },
      };
    }
    // Données identiques à la même version : doublon logique.
    const journal: EntreeJournal = {
      idEvenement: evenement.idEvenement,
      operation: evenement.operation,
      auteur: evenement.auteur,
      dateReception: maintenant,
      ancien: { ...entite.valeurs },
      nouveau: { ...evenement.donnees },
      statut: "doublon",
    };
    return { statut: "doublon", entite: { ...entite, historique: [...entite.historique, journal] } };
  }

  // Annulation : on marque annulé, on garde les valeurs et l'historique.
  if (evenement.operation === "annuler") {
    const journal: EntreeJournal = {
      idEvenement: evenement.idEvenement,
      operation: "annuler",
      auteur: evenement.auteur,
      dateReception: maintenant,
      ancien: { ...entite.valeurs },
      nouveau: { ...evenement.donnees },
      statut: "annulation",
    };
    return {
      statut: "annulation",
      entite: {
        ...entite,
        version: evenement.version,
        date: evenement.date,
        annule: true,
        valeurs: { ...evenement.donnees },
        historique: [...entite.historique, journal],
      },
    };
  }

  // Mise à jour normale (version plus récente).
  const journal: EntreeJournal = {
    idEvenement: evenement.idEvenement,
    operation: evenement.operation,
    auteur: evenement.auteur,
    dateReception: maintenant,
    ancien: { ...entite.valeurs },
    nouveau: { ...evenement.donnees },
    statut: "applique",
  };
  return {
    statut: "applique",
    entite: {
      ...entite,
      version: evenement.version,
      date: evenement.date,
      annule: evenement.annule === true,
      valeurs: { ...evenement.donnees },
      historique: [...entite.historique, journal],
    },
  };
}

// --- File sortante (en mémoire) ---

export type StatutFile = "en_attente" | "envoye" | "acquitte" | "echec";

export type ElementFile = {
  id: string; // clé d'idempotence
  entite: string;
  idCentral?: string;
  operation: OperationSync;
  donnees: Record<string, unknown>;
  tentatives: number;
  statut: StatutFile;
  creeLe: string;
  acquitteLe?: string;
  erreur?: string;
};

export type FileSortante = {
  elements: ElementFile[];
};

export function creerFile(): FileSortante {
  return { elements: [] };
}

export function enqueuer(file: FileSortante, element: Omit<ElementFile, "tentatives" | "statut">): FileSortante {
  // Déduplication par clé d'idempotence.
  if (file.elements.some((e) => e.id === element.id)) {
    return file;
  }
  return {
    elements: [
      ...file.elements,
      { ...element, tentatives: 0, statut: "en_attente" },
    ],
  };
}

export function marquerEnvoye(file: FileSortante, id: string): FileSortante {
  return {
    elements: file.elements.map((e) =>
      e.id === id ? { ...e, statut: "envoye", tentatives: e.tentatives + 1 } : e,
    ),
  };
}

export function acquitter(file: FileSortante, id: string, acquitteLe: string): FileSortante {
  return {
    elements: file.elements.map((e) =>
      e.id === id ? { ...e, statut: "acquitte", acquitteLe } : e,
    ),
  };
}

export function marquerEchec(file: FileSortante, id: string, erreur: string): FileSortante {
  return {
    elements: file.elements.map((e) =>
      e.id === id ? { ...e, statut: "echec", erreur } : e,
    ),
  };
}

export function elementsAReenvoyer(file: FileSortante): ElementFile[] {
  // Reprise : éléments non acquittés, dans l'ordre de création.
  return file.elements
    .filter((e) => e.statut !== "acquitte")
    .slice()
    .sort((a, b) => (a.creeLe < b.creeLe ? -1 : a.creeLe > b.creeLe ? 1 : 0));
}

export function reinitialiserEnAttente(file: FileSortante): FileSortante {
  // Après coupure, les « envoyé » non acquittés repassent en attente.
  return {
    elements: file.elements.map((e) =>
      e.statut === "envoye" ? { ...e, statut: "en_attente" } : e,
    ),
  };
}

// --- Modification locale avec contrôle de version ---

export type ResultatModificationLocale =
  | { statut: "applique"; entite: EntiteLocale }
  | {
      statut: "conflit";
      entite: EntiteLocale;
      conflit: { versionLocale: number; versionAttendue: number };
    };

export function appliquerModificationLocale(
  entite: EntiteLocale,
  nouvelleValeur: Record<string, unknown>,
  versionAttendue: number,
  maintenant: string,
  auteur?: string,
): ResultatModificationLocale {
  if (entite.version !== versionAttendue) {
    return {
      statut: "conflit",
      entite,
      conflit: { versionLocale: entite.version, versionAttendue },
    };
  }
  const journal: EntreeJournal = {
    idEvenement: `local-${maintenant}`,
    operation: "mettre_a_jour",
    auteur,
    dateReception: maintenant,
    ancien: { ...entite.valeurs },
    nouveau: { ...nouvelleValeur },
    statut: "applique",
  };
  return {
    statut: "applique",
    entite: {
      ...entite,
      version: entite.version + 1,
      valeurs: { ...nouvelleValeur },
      historique: [...entite.historique, journal],
    },
  };
}
