# Hypothèses de charge (point 10.3)

## Contexte
- Application web avec base PostgreSQL, synchronisation entrante authentifiée et file sortante persistante.
- Objectif : décrire les scénarios normal, pic et rupture, et les métriques attendues. Aucune mesure réelle n'a été faite dans cette branche.

## Scénarios
### Normal
- 50 utilisateurs simultanés (étudiants/enseignants/doctorants).
- 5 événements centraux par minute, 10 écritures sortantes par minute.
- Latence cible p95 < 500 ms sur les endpoints de lecture ; erreurs < 1 %.

### Pic
- 200 utilisateurs simultanés pendant 10 minutes (rentrée, publication de notes).
- 50 événements centraux par minute, 100 écritures sortantes par minute.
- Latence cible p95 < 2 s ; erreurs < 5 % ; file sortante sans perte (redémarrage OK).

### Rupture
- 500+ utilisateurs simultanés ou central indisponible.
- Comportement attendu : dégradation gracieuse (cache local, file sortante), pas d'écrasement silencieux, journalisation des erreurs, reprise après retour du central.

## Métriques à mesurer (à faire)
- Latence p50/p95/p99 par endpoint.
- Taux d'erreur par code HTTP.
- Taille et âge de la file sortante.
- Temps de reprise après coupure.
- Usage CPU/mémoire PostgreSQL.

## Statut
- Partiel : hypothèses écrites. Mesures réelles et test de charge à réaliser avant de marquer Fait.
