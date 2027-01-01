# Demande d'évolution — conversion PDF des formats bureautiques (côté central)

Date : 2027-01-01
Destinataire : équipe du système central (source de vérité des fichiers)
Origine : lecteur de documents intégré de U-Connect (web)

## Contexte

Le lecteur intégré affiche :

- les **PDF** avec un rendu réel par pages (pdfjs-dist) ;
- les **images** (zoom, rotation, téléchargement) ;
- les **textes, CSV et Markdown** en lecture brute sûre (jamais interprétés comme HTML) ;
- les **autres types** par une carte de téléchargement (type, taille, bouton Télécharger).

Pour les **formats bureautiques** (Word `.doc/.docx/.odt/.rtf`, Excel `.xls/.xlsx/.ods`,
PowerPoint `.ppt/.pptx/.odp`), la maquette validée prévoit un **aperçu sous forme de PDF
converti côté serveur**, avec le bandeau :

> Aperçu converti en PDF. La mise en page peut différer du fichier Word.

Le téléchargement doit toujours remettre le **fichier d'origine**.

Aucune conversion locale ni approximation n'est faite dans U-Connect (pas de faux rendu,
pas de bibliothèque de conversion embarquée). Tant que le central n'expose pas la
conversion, le lecteur affiche une carte claire (type, taille, bouton Télécharger) —
jamais un rendu approximatif.

## Capacité demandée au central

Un point d'entrée en lecture seule qui renvoie, pour un fichier déjà connu du central,
un PDF dérivé, selon les règles d'accès existantes du fichier source (mêmes contrôles
que la lecture du fichier d'origine : fichier inconnu → 404, fichier d'une autre
personne → 403, copie annulée → 410).

### Contrat proposé (à ajuster par l'équipe centrale)

```
GET {CENTRAL}/api/v1/fichiers/{fichierId}/pdf
Authorization: Bearer <clé de l'intégration>
```

Réponses :

| Statut | Sens | Corps |
|---|---|---|
| `200` | Conversion disponible | `application/pdf`, flux du PDF dérivé |
| `202` | Conversion en cours (asynchrone) | `{ "statut": "en_cours", "reprise_apres_ms": 1500 }` ou en-tête `Retry-After` |
| `404` | Fichier inconnu | `{ "erreur": "FICHIER_INTROUVABLE" }` |
| `403` | Accès refusé | `{ "erreur": "ACCES_REFUSE" }` |
| `410` | Copie annulée | `{ "erreur": "COPIE_ANNULEE" }` |
| `415` | Format non convertible | `{ "erreur": "CONVERSION_NON_PRISE_EN_CHARGE", "type": "…" }` |
| `422` | Fichier illisible ou corrompu | `{ "erreur": "CONVERSION_IMPOSSIBLE" }` |
| `503` | Service de conversion indisponible | `{ "erreur": "CONVERSION_INDISPONIBLE" }` |

En-têtes attendus sur `200` :

- `Content-Type: application/pdf`
- `Content-Length`
- `X-Content-Type-Options: nosniff`
- `Cache-Control: private, no-store`
- `X-Document-Source: <fichierId>` (facultatif, traçabilité)
- `X-Pdf-Sha256: <empreinte du PDF dérivé>` (facultatif, contrôle d'intégrité)

Règles :

1. Le PDF dérivé ne remplace jamais le fichier d'origine ; le téléchargement reste le
   fichier source (nom, type, taille d'origine).
2. La conversion est faite **côté central** (ou par un service mandaté par lui) ; le web
   ne fait qu'afficher le PDF renvoyé.
3. Taille maximale du PDF affiché : 50 Mo (au-delà, carte de téléchargement).
4. Le rendu doit être stable pour un même fichier (mise en cache côté central possible).
5. Les documents sans capacité de conversion répondent `415` : le lecteur affiche alors
   la carte de téléchargement.

## Côté U-Connect (déjà en place)

- Le champ `convertUrl` du modèle de document du lecteur
  (`src/features/lecteur/domain/lecteur.ts`, type `LecteurDocument`) porte l'URL du PDF
  converti. Il est actuellement `null` pour toutes les sources (pièces jointes de
  messagerie, documents officiels de l'étudiant).
- Dès que le central expose le point d'entrée, il suffit de renseigner `convertUrl`
  dans `src/features/lecteur/server/lecteur-service.ts` (fonction `documentDepuisPiece`
  pour les pièces jointes) pour que le lecteur :
  - affiche le bandeau « Aperçu converti en PDF. La mise en page peut différer du
    fichier Word. » ;
  - rende le PDF page par page (compteur, zoom, rotation, plein écran) ;
  - conserve le téléchargement du fichier d'origine.
- Si `convertUrl` reste `null` ou si la conversion échoue (415/422/503), le lecteur
  affiche une carte claire avec type, taille et bouton Télécharger.

## Hors périmètre

- Aucune modification du lecteur n'est nécessaire pour les PDF, images, textes, CSV et
  Markdown : ils sont déjà servis par les routes existantes.
- Aucune copie cachée, aucun accès base nouveau, aucun secret côté client.
