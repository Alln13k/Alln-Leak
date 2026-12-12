# Preuves de livraison — 12 décembre 2026

## Code à la racine des branches

Migration sans réécriture d’historique : bot 3385e940de087db5dfeb4523a06e1066e8b20dbb,
web 2fdb9aaab042f179196bdf6238e79b5550fc563d. Les applications sont à la racine,
avec README, package.json, CI et guides adaptés. Exports isolés validés :
10 tests bot et vérifications des 27 commandes ; 1 test de proxy web et build.
Vercel confirme rootDirectory=null, productionBranch=web. Déploiement READY :
alln-leak-panel-a08goxjuq-mrfayzlis-projects.vercel.app. Domaine stable vérifié
à 13 h 45 (Paris) : 18 contrôles réussis, aucune erreur JavaScript. Les secrets
existants sont conservés ; les 503 restent attendus sans bot Oracle raccordé.
Les sections suivantes décrivent les états antérieurs à cette migration.

## Branches bot et web

Production Branch Vercel : web ; Root Directory : web. Commit de code vérifié
04bd6659f8c2d495b3e5a6d77ba2f21f0cf0da62, déploiement READY
alln-leak-panel-cmzfsd71z-mrfayzlis-projects.vercel.app. Vérification du domaine
stable à 13 h 28 (Paris) : 18 contrôles réussis, aucune erreur JavaScript.
Les captures live montrent la typographie Manrope et le verre arrondi.
Les réponses API 503 sont attendues sans BOT_API_URL et sans bot Oracle installé.

Les exports autonomes passent : bot 10 tests + vérification des 27 commandes ;
web 1 test de proxy + build. Les CI des points de séparation sont vertes :
[bot](https://github.com/Alln13k/Alln-Leak/actions/runs/48974033511),
[web](https://github.com/Alln13k/Alln-Leak/actions/runs/48974032778).
Le premier aperçu bot a échoué avant ajout du garde-fou Vercel ; les commits
suivants désactivent ses déploiements, sans embarquer de site sur la branche bot.
main reste une sauvegarde et conserve les tests d’intégration croisés.

## Passe arrondie, grasse et liquid glass

Les quatre scénarios Chromium passent avec Manrope chargée, titres ≥750, panneaux
de rayon 28 px et backdrop-filter actif. Le test exige une réponse réelle du tilt
au pointeur, puis une transformation nulle en mouvement réduit. Les captures
desktop/mobile de la passe sont inspectées et remplacent les précédentes.
Le bot et les handlers API restent inchangés.

## Passe monochrome et typographie

Code UI : `b3198b2b80ec2855d12a4ecdf4f3c7e7e35492eb`, production Vercel READY
`dpl_35oRt1G9r4j6x1UrJBxTbUog58Kc`. La [CI dédiée](https://github.com/Alln13k/Alln-Leak/actions/runs/48972057917)
est réussie. Quatre parcours Chromium passent, dont typo réellement chargée,
palette monochrome, noms accessibles et intégralité du parcours CRUD existant.
Le rapport live actualisé valide 16 contrôles et aucune erreur JavaScript.
Les captures de production desktop/mobile ont été inspectées. Aucun code du bot
ni handler API n’a été modifié dans cette passe ; seules leur distribution locale
et les vérifications d’assets ont été adaptées aux nouvelles polices.

Les preuves de la livraison initiale ci-dessous restent historiques ; le rapport
live et le guide DESIGN.md décrivent désormais Signal & Bruit.

## Code et vérifications locales

| Exigence | Preuve actuelle |
|---|---|
| Monorepo bot/web séparé | Manifests distincts, chemins de démarrage et configuration Vercel |
| Erreurs, environnement, arrêt | environment.js, index.js, application.js ; runtime.test.js |
| Isolation GUILD_ID | scope.js, gardes du routeur et des services ; runtime/roleEngine tests |
| Permissions et hiérarchie | moderationAccess.js ; admin.test.js et contrôles raidtrap |
| Publications CRUD/recherche/tags/archives | leaks.js, /leak, API et scénario Chromium complet |
| Catalogue public sans privé/archives | façade catalog, filtres serveur, scénario Chromium |
| Six conditions de rôles, ajout/retrait | roleEngine.test.js sur chaque condition et événement concurrent |
| Commandes personnalisées | customCommands.js, /action, tests API/admin/Chromium |
| Configuration stricte et synchronisée | config.js, panelConfig.js, tests invalides sans écriture partielle |
| Audit dédié | GET /api/audit, tests API, affichage navigateur |
| Proxy serveur authentifié | webProxy.test.js, refus d’accès navigateur et aucun secret retourné |
| UI Signal & Bruit sans perte métier | 4 scénarios Chromium ; typo, noms accessibles et captures inspectées |
| Responsive et accessibilité | dock connecté, onglets, mode réduit, annulation de confirmation |
| Déploiement uniquement web | dry-run Vercel : 19 fichiers non vides, web/package.json présent, aucun fichier inattendu |
| Secrets hors code | exclusions Git/Vercel ; variables Vercel Hidden/Secret confirmées |

Commandes exécutées avec succès :

```text
npm test             11/11
npm run check        6 scripts, 27 commandes, 50 clés, interactions/services validés
npm run build        dist généré
npm run test:e2e     4/4 Chromium pour la passe monochrome
node --check         75 fichiers JS, aucune erreur
git diff --check     aucune erreur
```

Les API et le stockage sont réels dans les tests de bout en bout ; le transport
Discord est simulé, afin de ne rien publier sur le serveur de l’administrateur.
Le bot réel sera installé ensuite sur Oracle Free, conformément à sa demande.
La vérification réelle Discord est décrite dans ORACLE.md et reste une étape
d’installation, pas une preuve prétendument obtenue pendant le développement.

Les captures sont copiées dans docs/screenshots/. Aucune donnée réelle ni clé
d’administration n’y figure. Les temps d’animation sont adaptés au mode réduit ;
aucune promesse de FPS identique sur tous les matériels n’est déduite des tests.

## État distant

Code poussé : `ac4d752e52eb077784ed325166e9e06235a0544f`, après le bloc `ee205eb`.
La CI Linux est [réussie](https://github.com/Alln13k/Alln-Leak/actions/runs/48970188974),
y compris npm ci, tests bot, six checks, build web et trois tests Chromium.

Déploiement : `dpl_14qQjdGAmLdpQVLnzUjD5g6HZ3ey`, production READY, source Git
main/ac4d752 ; deux fonctions Node seulement : api/catalog et api/control.
Alias : https://alln-leak-panel.vercel.app. Les deux secrets sont présents en
production, type Secret/Hidden ; BOT_API_URL attend l’installation Oracle.

Le [rapport live](live-verification.json) valide 14 contrôles HTTP/navigateur :
pages et huit assets HTML/CSS/JS/polices accessibles, CSP présente, fontes chargées,
sidebar positionnée, largeur mobile correcte, aucune erreur JavaScript et erreurs
API 503 maîtrisées. Ces 503 prouvent l’état de raccordement manquant ; ils ne sont
pas présentés comme une connexion réussie à Discord. Les captures live sont
inspectées et conservées dans screenshots/.
