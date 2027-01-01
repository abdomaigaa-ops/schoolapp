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

## Cible élargie : plus de 20 000 étudiants (audit du 01/01/2027)

Les scénarios ci-dessus (50 / 200 / 500+ utilisateurs) restent la base
fonctionnelle. La cible de dimensionnement est désormais **plus de 20 000
étudiants**. Ce qui suit est une **hypothèse à vérifier par la mesure**, pas
un résultat.

### Hypothèses de dimensionnement (à valider)
- Population : 20 000 étudiants, environ 1 500 enseignants, quelques dizaines
  de doctorants encadrés ; deux déploiements séparés (école, UAM).
- Pic de rentrée / publication des notes : 10 à 15 % de la population active
  dans la même demi-heure, soit 2 000 à 3 000 sessions ouvertes ; débit
  soutenu supposé de 200 à 500 requêtes par seconde sur les lectures
  (emploi du temps, notes, notifications).
- Synchronisation centrale : lots de plusieurs milliers d'événements par
  journée de rentrée. L'API `POST /api/v1/central/sync` traite un événement
  par requête (corps limité à 1 Mio, un seul événement JSON), ce qui plafonne
  le débit d'ingestion au nombre de requêtes parallèles acceptées ; à mesurer.
- Le calcul de mot de passe est désormais asynchrone (scrypt sur le pool de
  threads Node, `src/lib/password.ts`), pour ne pas bloquer la boucle
  d'événements pendant les vagues de connexion.
- Limites de débit en mémoire bornées (`src/lib/memoire-bornee.ts`), mais
  propres à chaque instance : en multi-instance, il faut une limite partagée.

### Ce qui reste à mesurer (aucune valeur n'est affirmée ici)
1. Latence p50/p95/p99 par écran et par route API (notes, emploi du temps,
   notifications, messagerie, surveillances) sur une base d'au moins
   20 000 étudiants et plusieurs centaines de milliers de lignes `Grade`,
   `Absence`, `Notification`.
2. Comportement du pool Prisma sous saturation : définir
   `connection_limit` et `pool_timeout` dans `DATABASE_URL` (voir
   `.env.example`) et mesurer les délais d'attente. Aucun réglage n'est
   fixé dans le code tant que la mesure n'a pas été faite.
3. Ingestion de la synchronisation : 1 000 puis 10 000 événements à la
   suite, avec rejeu et coupure, mémoire du processus et taille de la file
   sortante.
4. Coût des requêtes non paginées repérées par l'audit (123 `findMany` dans
   `src`, 35 `take`/`skip` au total).
5. Reprise après panne du central et taille des cookies de session.

Protocole : voir `docs/RECETTE-ETAPE10.md`. Les chiffres ne sont consignés
ici qu'après exécution réelle, avec date, machine et jeu de données.

