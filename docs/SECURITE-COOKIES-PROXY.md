# Cookies de session et confiance au proxy (constat S6)

## Ce que fait le code

`isSecureRequest()` (`src/lib/session.ts`) décide si les cookies de session
(`schoolapp_student`, session courte de changement de mot de passe, session
enseignant) portent l'attribut `Secure`. Ordre de décision :

1. `COOKIE_SECURE=true` → cookie `Secure` ; `COOKIE_SECURE=false` → cookie sans
   `Secure`. Ce drapeau est prioritaire et suffit en production.
2. Sinon, l'en-tête `x-forwarded-proto` est lu : `https` → `Secure`,
   `http` → pas de `Secure`.
3. Sans cet en-tête : hôte local ou réseau privé (`localhost`, `127.0.0.1`,
   `192.168.*`, `10.*`, `172.16-31.*`) → pas de `Secure` ; autre hôte en
   production → `Secure`.

## Risque

`x-forwarded-proto` est fourni par le client s'il n'y a pas de proxy devant
l'application. Un client peut donc envoyer `X-Forwarded-Proto: http` pour
obtenir un cookie sans `Secure` (le cookie reste `HttpOnly` et `SameSite=Lax`,
mais peut alors transiter en clair si le site est aussi servi en HTTP).

## Ce qui est demandé à l'exploitant

1. **Production HTTPS** : positionner `COOKIE_SECURE=true`. L'en-tête n'est
   alors plus consulté.
2. **Proxy inverse** (nginx, Caddy, etc.) : le proxy doit poser ou écraser
   `X-Forwarded-Proto` et `X-Forwarded-For` (ex. nginx :
   `proxy_set_header X-Forwarded-Proto $scheme;`). Ne jamais relayer la valeur
   envoyée par le client.
3. **Sans proxy** : laisser `x-forwarded-proto` non défini ; le repli par hôte
   et `NODE_ENV=production` met `Secure` sur tout hôte public.
4. **Développement** : `COOKIE_SECURE=false` explicite ou hôte local.

## Limite connue

La limite de tentatives par IP (`fix/connexion-limite-ip`) lit la première
valeur de `x-forwarded-for`. Derrière un proxy de confiance qui écrase cet
en-tête, elle est fiable ; sans proxy, un client peut la contourner. Elle
complète la limite par identifiant en base (`LoginAttempt`), qui reste la
barrière principale.

Statut S6 : comportement documenté ; aucune modification de code (le drapeau
`COOKIE_SECURE` existait déjà et reste le réglage recommandé).
