# Pièces jointes de messagerie : suppression et retrait

Mise à jour : 27/12/2026.

## Constat

- Le modèle `FichierMessage` contient : `id`, `nom`, `type`, `taille`, `version`, `content`, `uploadedPar`, `createdAt`.
- Il n'a ni statut, ni date de suppression, ni champ de retrait.
- La route `GET /api/v1/fichiers/[id]/contenu` sert le contenu local. Copie absente (`content` vide) : 503. Autre utilisateur : 403. Fichier inconnu : 404.
- Aucune route de suppression ou de retrait d'une pièce jointe de messagerie n'existe.
- La suppression d'un message ne supprime pas la ligne `FichierMessage` correspondante.

## Décision

Aucune suppression ni aucun retrait n'est prévu aujourd'hui. Aucune règle métier n'a été ajoutée. La pièce jointe reste lisible par les participants du fil et par son auteur.

## Si un retrait est demandé plus tard

Il faudra une décision écrite (qui peut retirer, quel délai, quel effet sur les messages déjà envoyés), puis un champ de statut ou de date de retrait et une migration. En attendant, la route répond 410 uniquement pour les copies officielles annulées (`CopieLocale`) ; ce n'est pas le cas des pièces jointes de messagerie.

Voir aussi `docs/SUIVI-HARMONISATION.md`, section H.
