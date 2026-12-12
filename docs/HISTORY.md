# Alln-Leak

> Archive historique. L’état normatif et les instructions à jour sont dans le
> README.md racine et les guides ORACLE.md, VERCEL.md, DESIGN.md et VERIFICATION.md.

## Exécution complète — objectif actif

Configuration étendue : activation auto-modération et sécurité, exemptions de rôles,
fenêtre/seuil d'arrivées, âge minimum avant liens et action kick/ban. Ces paramètres,
auparavant lus sans métadonnées, sont désormais validés et pilotent les services.

Livraison : PM2 attend 12 secondes pour l'arrêt, impose une instance fork et
limite les relances rapides. `scripts/prepare-secrets.mjs` prépare les fichiers
locaux ignorés sans afficher les valeurs ; `--vercel` les transmet par stdin
au projet de production confirmé. Workflow GitHub Actions ajouté pour les tests
bot, composants, build et navigateur sur Node 22. Résultats locaux actuels :
11 tests bot/API, 6 contrôles historiques et 2 scénarios Chromium réussis.

Tests supplémentaires : runtime application (chargement avant login, refus de
guilde étrangère, fermeture des écouteurs), six conditions de rôles avec attribution
et retrait, données inconnues/étrangères et événement concurrent pendant une
attribution. Les captures navigateur desktop/mobile sont conservées sous
`test-results/` (ignoré par Git).

Tests navigateur ajoutés : `playwright.config.js` et `tests/e2e/`. Le serveur de
fixture exécute les vraies routes web et bot sur stockage temporaire ; seul le
client Discord est simulé. Les scénarios couvrent publication/aperçu/édition/
archive/restauration/suppression, confidentialité du catalogue, commandes, règles,
configuration, audit, refus d'accès et largeur mobile. Exécution : `npm ci`,
`npm --prefix bot ci`, `npx playwright install chromium`, `npm run test:e2e`.

Développement web : `npm --prefix web run dev` sert les vrais handlers Vercel
sur 127.0.0.1:4173, avec la même CSP. Configurer `web/.env.local`. HTTPS est
obligatoire en production ; HTTP boucle locale n'est accepté qu'avec
NODE_ENV=development et BOT_API_ALLOW_LOCAL_HTTP=true. Ajout du socle de tests
navigateur Playwright pour valider le formulaire → proxy → API → stockage → réponse.

Les dépendances du bot sont installées dans `bot/node_modules` via `npm --prefix bot ci` ;
les dépendances racine servent uniquement aux outils de vérification navigateur.

Interface finalisée autour de deux parcours : catalogue public et panel privé
avec navigation publications/commandes/rôles/configuration/audit. Formulaire et
aperçu Discord côte à côte, filtres catégorie/archive, restauration d'archive,
édition avec renommage de commandes et changement de rôle cible, activation de
règles, champs JSON de configuration, erreurs annoncées et session mémoire de
30 minutes. Mise en page responsive et navigation clavier prévues. Les contenus
utilisateur sont insérés par textContent, sans HTML interprété.

Site public ajouté à `/` : recherche texte/catégorie/tag, pagination et cartes
des seules publications explicitement publiques. Administration déplacée vers
`/admin.html`. Le build inclut les deux pages et leurs scripts. Sans VPS connecté,
le catalogue affiche son indisponibilité réelle ; aucune donnée de démonstration
n'est envoyée aux visiteurs.

API complétée : GET `/api/audit`, `/api/leaks` paginé, `/api/catalog` filtré
public uniquement, `/api/rules`, `/api/commands`, `/api/config` et `/api/state`.
POST conserve leaks/rules/commands/config. Contrôle du Content-Type, limite 32 Kio,
limite 240 requêtes/minute/adresse directe du reverse proxy, identifiant de requête
et audit des refus de mutation. Le proxy authentifié relaie les lectures dédiées.
`web/api/catalog.js` fournit la façade publique sans exposer de secret ni d'IDs
de salon/message. Les publications members et les archives n'y apparaissent pas.

Moteur de rôles : validation des rôles Discord à l'enregistrement, file par membre
avec rattrapage des événements concurrents, cache REST des tags (60 s), erreurs
de profil n'interrompant pas les autres conditions, réconciliation sans chevauchement
et arrêt attendu. Les règles actives du panel ont priorité sur l'ancien watcher
statusRole pour un même rôle cible. État de synchronisation exposé à l'API.

Passe publications : visibilité public/members explicite (membres par défaut),
recherche paginée par texte/catégorie/tag/archive, restauration d'archive,
salon configurable depuis le panel. Une création ne peut plus réutiliser un ID
existant. Les suppressions tolèrent un message déjà supprimé sur Discord.
Validation des objets imbriqués automod/logs et des seuils renforcée.

Passe modération : les automatismes anti-spam, sécurité, raidtrap et seuils de
warns passent par le contrôle commun des permissions/hiérarchies. `/clear` vérifie
les permissions effectives du salon et ne transforme plus un refus en succès.
Le raidtrap rapporte séparément suppression et kick ; les erreurs de sanction
ne sont plus absorbées par le système de seuils. Les audits peuvent identifier
un acteur Discord ou automod en plus de l'administrateur du panel.

Les verrouillages raid ne comptent plus comme réussis après un refus Discord.
Le déverrouillage utilise aussi les snapshots persistés et ne réinitialise pas
un salon sans snapshot. La vérification du règlement refuse les rôles gérés,
inaccessibles ou administrateurs et ne confirme plus une attribution échouée.

Le bloc initial est poussé sur `https://github.com/Alln13k/Alln-Leak`, branche
`main`, commit `ee205eb`. La suite renforce le runtime, l'isolation, les routes
et le parcours web. Vercel hébergera uniquement `web/` ; le bot sera installé
ultérieurement par l'administrateur sur Oracle Free avec les instructions livrées.

Entrée scindée : `bot/src/index.js` charge l'environnement avant les modules,
gère SIGINT/SIGTERM et les erreurs fatales avec code de sortie non nul.
`bot/src/application.js` compose le client, le routeur et les services, charge
les commandes avant la connexion et ferme API, timers, écouteurs et Gateway.
Le déploiement des commandes utilise aussi des chemins indépendants du cwd et
signale un code d'échec si Discord refuse l'enregistrement.

Passe runtime : `bot/src/scope.js` centralise l'autorisation de la guilde ; les
services accueil, compteur, statut, vocal et logs sont désormais filtrés. Le
chargeur de commandes utilise des chemins relatifs aux modules et rejette les
doublons. `bot/src/environment.js` charge `bot/.env` indépendamment du cwd et
valide les identifiants, port et placeholders. Les fixtures historiques utilisent
une guilde explicite afin de tester le comportement réel sans bypass de sécurité.

Vercel : compte connecté, projet `alln-leak-panel` créé dans l'équipe
`mrfayzlis-projects`, dossier racine `web`, framework Other, build `npm run build`,
sortie `dist`, Node 22.x, sources hors racine exclues. Le dossier local `web/`
est lié ; `.vercel/` et `.env.local` restent ignorés par Git. Le bot n'est pas
déployé sur Vercel. La liaison GitHub et la validation du déploiement sont en cours.

## Intervention suivante — commandes personnalisées et configuration web

Ajout de `bot/src/commands/action.js` et
`bot/src/services/customCommands.js`. Les commandes sont des réponses textuelles
exécutées par `/action nom:...`, sans évaluation de code. Accès everyone/staff/admin,
activation, réponse publique/éphémère et variables `{user}` / `{server}`.
Le panel les stocke via `/api/commands` ; aucun redéploiement nécessaire après édition.
Exécuter `npm run deploy` une fois pour enregistrer la nouvelle commande `/action`.

Ajout de `bot/src/services/panelConfig.js` : paramètres exposés avec leurs métadonnées,
validation des salons/rôles sur la guilde et synchronisation via le service config.
Ajout de `bot/src/services/audit.js` : 200 dernières mutations web réussies, sans corps
de requête ni secrets, avec acteur partagé `panel-admin`. Les routes sont accessibles
uniquement après authentification. Le proxy Vercel accepte commands/config.
L'interface et les tests associés sont complétés dans cette intervention.

Le panel comporte les formulaires de commandes, la configuration et le journal
d'activité. Ajout de `bot/src/services/moderationAccess.js`, utilisé par ban/kick/
mute/unmute : permissions réelles Discord de l'opérateur et du bot, hiérarchie,
protection propriétaire/bot/soi-même, refus timeout administrateur. Les réponses
sont différées avant les appels réseau. `saveConfig` valide désormais chaque
champ avant mutation et rejette les clés inconnues, même hors panel.

Interface raccordée : création/édition/suppression de commandes, modification et
activation/désactivation des règles, champs de configuration générés depuis le
schéma du bot, état connecté et 30 dernières entrées du journal. Pour modifier
une commande conserver son nom ; pour modifier une règle conserver son rôle
cible. Un changement de nom ou de rôle crée une entrée distincte, supprimer
l'ancienne si nécessaire. Déconnexion : clé et état effacés de la mémoire/UI.

Tests ajoutés : `bot/tests/admin.test.js` (permissions, hiérarchie, réponses
personnalisées, configuration atomique et fichier vide), `bot/tests/webProxy.test.js`
(authentification et routage du proxy). Le test API vérifie aussi commands/config,
l'absence de fuite du secret et les changements invalides sans écriture partielle.
Un fichier JSON vide est désormais une corruption bloquante ; la lecture de la
configuration n'écrit plus les valeurs par défaut par-dessus les données.

Incident de validation : le premier lancement de `admin.test.js` importait le
stockage trop tôt. Il a écrit `footer: Conservé` dans la configuration locale,
créé une commande de test `guide` et un fichier `broken.json` vide. L'ordre des
imports a été corrigé pour choisir le stockage temporaire avant les modules.
Le footer est rétabli à la valeur par défaut `Alln UTILS` ; sa valeur antérieure
exacte n'avait pas été sauvegardée et reste à vérifier par l'administrateur.
La configuration obtenue avant cette remise à défaut est sauvegardée localement
dans `bot/backups/test-recovery-config.json`. Les fichiers purement issus du
test sont retirés après vérification de leur contenu. Aucun autre paramètre
de la configuration n'est volontairement modifié par cette récupération.

`npm run check` utilise maintenant `bot/scripts/check-isolated.mjs` : copie des
sources/scripts dans `bot/tmp/check-*`, stockage temporaire et nettoyage garanti.
Les six contrôles historiques sont exécutés dans cette copie, avec les dépendances
résolues depuis les dossiers parents. Ne pas lancer les anciens scripts directement
contre les données d'un bot actif. Aucun changement de variable d'environnement
nécessaire pour les nouvelles fonctions. `npm test` exécute les tests métier/API.

Les sections ci-dessous décrivent les étapes précédentes ; les fonctionnalités
commands/config/audit indiquées comme absentes dans leur historique sont désormais
implémentées comme décrit dans cette section.

Le contrôle des composants vérifie désormais la présence des commandes attendues
et l'absence de doublons, au lieu d'imposer l'ancien nombre fixe de 25 commandes.
Validation de cette intervention : huit tests métier/API/proxy, build web et
contrôles historiques exécutés en copie isolée. Aucun appel Discord réel ni
déploiement distant ; l'interface n'a pas encore été vérifiée dans un navigateur.

## Alln-Leak — intervention du 12 décembre 2026, première tranche codée

Cette section remplace les chemins de lancement des sections historiques ci-dessous.
Le dépôt est désormais séparé en `bot/` (Node/discord.js, VPS permanent) et `web/`
(panel HTML/JS avec fonction Node Vercel). Aucun déploiement distant n'a été effectué.
Le remote local `origin` pointe maintenant vers
`https://github.com/Alln13k/Alln-Leak.git`, après vérification du dépôt cible vide.
Les fichiers sont locaux, sans commit ni push pendant cette intervention.

### Arborescence et état réel

```text
package.json                   Raccourcis start/deploy/check/test/build
README.md                      Passation et historique
bot/package*.json              Dépendances et verrouillage du bot conservés
bot/.env.example               Environnement bot et API
bot/ecosystem.config.cjs        PM2, une seule instance
bot/src/                       Code existant déplacé, commandes et services
bot/src/api.js                 API privée state/leaks/rules
bot/src/commands/leak.js        Commande create/edit/archive/delete/search
bot/src/services/leaks.js      Validation, stockage et synchronisation Discord
bot/src/services/roleRules.js  Règles customStatus/activity/status/tag/role/boost
bot/src/store.js               Stockage JSON, répertoire configurable
bot/tests/services.test.js     Validation des publications et règles
bot/tests/api.test.js          Authentification et persistance API en stockage temporaire
bot/scripts/                   Contrôles historiques (touchent parfois data/)
bot/data/                      Données existantes déplacées si présentes, hors Git
web/package.json               Build indépendant sans dépendances externes
web/build.mjs                  Génère dist à partir de public
web/public/                    Formulaires, aperçu, liste/recherche et règles
web/api/control.js             Proxy authentifié vers le VPS, secret bot côté serveur
web/vercel.json                Build, sortie, en-têtes de sécurité
web/.env.example               Variables serveur Vercel
```

Codé : publications avec titre, description, catégorie, tags et lien HTTPS,
édition, archivage visuel et suppression du message ; panneau CRUD avec aperçu ;
règles de rôles ajoutables/supprimables via le panel. Pas d'upload local : publier
un lien HTTPS vers le fichier. Les anciens modules restent disponibles.
Le catalogue des commandes reste celui de `bot/src/commands` ; la création de
commandes personnalisées, la configuration globale depuis le panel, les logs web
et le workflow de validation éditoriale restent à implémenter.

Les règles sont synchronisées au démarrage, aux événements membre/présence/user
et toutes les cinq minutes, séquentiellement. Le tag est lu par REST via
`primary_guild.identity_enabled` et `identity_guild_id` ; un champ absent est
inconnu et ne déclenche pas de retrait. Une présence indisponible est également
ignorée. Le temps réel du tag dépend des données fournies par Discord.
Une règle désactivée/supprimée laisse les rôles déjà attribués. Ne pas cibler un
rôle déjà piloté par l'ancien service statusRole ; celui-ci est conservé.
Les rôles cibles sont gérés intégralement par leur règle (y compris les retraits).

### Installation et environnement

```sh
npm --prefix bot ci
cp bot/.env.example bot/.env
npm run build
npm test
npm run deploy
npm start
```

Sous PowerShell remplacer `cp` par `Copy-Item`. Lancer via les commandes racine,
qui fixent le répertoire du bot. L'ancien `.env` racine, s'il existe, doit être
copié localement vers `bot/.env` ; ne jamais le committer. Les dépendances racine
préexistantes peuvent rester localement, l'installation de référence est `bot/`.

Bot : `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, `LEAK_CHANNEL_ID` ; intents membres,
présences et contenu des messages à activer. `BOT_API_SECRET` (au moins 32 caractères,
64 aléatoires recommandés) active l'API ; `BOT_API_HOST=127.0.0.1`,
`BOT_API_PORT=3001`, `BOT_DATA_DIR` facultatif. Une seule guilde est prise en charge.

Web : `BOT_API_URL=https://bot.example.com`, même `BOT_API_SECRET` que le VPS,
et `PANEL_ADMIN_KEY` distinct, aléatoire, au moins 32 caractères. Aucun préfixe
public. La clé du panel est saisie par l'administrateur et gardée uniquement en
mémoire du navigateur. Il s'agit d'une authentification administrateur partagée,
pas encore d'OAuth Discord ni d'une gestion de comptes individuels.
Générer chaque secret séparément : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### VPS Oracle et Vercel

Sur le VPS : Node 22+, installer avec `npm --prefix bot ci`, configurer `bot/.env`,
puis `pm2 start bot/ecosystem.config.cjs`, `pm2 save`, `pm2 startup` et exécuter
la commande de démarrage système indiquée par PM2. Sauvegarder `bot/data/` ou le
répertoire configuré avant chaque mise à jour ; ne lancer qu'une instance.
Discord.js assure la reconnexion Gateway ; PM2 relance les sorties du processus.
Le démarrage du bot ferme les nouvelles règles et l'API lors de SIGINT/SIGTERM.

Exposer l'API uniquement via un reverse proxy HTTPS (exemple Caddy) :

```text
bot.example.com {
  reverse_proxy 127.0.0.1:3001
}
```

Configurer DNS et ingress Oracle/pare-feu pour 443 (et 80 pour certificat),
garder 3001 privé. Ajouter une limite de requêtes au proxy avant exposition publique.

Vercel : importer `Alln13k/Alln-Leak`, choisir Root Directory **web**, framework
**Other**, build `npm run build`, output `dist`, Node 22+. Définir les trois
variables web pour l'environnement ciblé, puis déployer. Les fonctions `api/`
restent côté serveur. Le bot permanent ne tourne pas sur Vercel. Sans domaine
HTTPS joignable pour le VPS, le build réussit mais les actions du panel échouent.
Aucun outil Vercel n'étant disponible dans cette session, le projet n'a pas été créé.

### Changelog, limites et suite

- Déplacement du bot et de ses données présentes dans `bot/`, ajout du panel `web/`.
- Ajout du service publications, commande `/leak`, règles de rôles et API authentifiée.
- Refus des interactions/message/member join des autres guildes dans le routeur principal.
- Suppression des faux succès ban/mute/unmute ; mute par défaut 60 minutes et borne 28 jours.
- Lecture JSON corrompue désormais bloquante ; cache config publié après écriture.
- Validation stricte des booléens ; la validation globale de saveConfig reste à finir.
- Stockage JSON conservé pour cette tranche : une instance, pas de transaction entre
  Discord et le disque ; une panne disque après envoi peut créer un message non suivi.
- Restent : permissions de modération/hiérarchie complètes, transactions/outbox,
  migration SQL, OAuth2 et audit nominatif, rate limiting, commandes personnalisées,
  upload, pagination, validation éditoriale, tests Discord et déploiement réel.
- Les anciens services ne sont pas tous filtrés par GUILD_ID : installer le bot
  uniquement sur la guilde prévue tant que leur refonte n'est pas terminée.
- Vérification de cette tranche : build web réussi, tests métier et API isolée,
  26/26 définitions de commandes valides, syntaxe de 64 fichiers JS validée.
  Aucun test connecté à Discord ni publication distante effectué. Les scripts
  historiques qui touchent les données n'ont pas été exécutés.
- GitHub confirme que Alln13k/Alln-Leak existe, est public et vide à cette étape.
  La configuration .env racine existante a été copiée vers bot/.env si ce fichier
  était absent, sans affichage des secrets.

Sources API : https://github.com/discord/discord-api-docs/blob/main/developers/resources/user.mdx
et https://discord.js.org/docs/packages/discord.js/main/User%3AClass.

## Passation — audit initial du 12 décembre 2026

État : analyse initiale et proposition d'architecture, sans modification du code métier.
Le bot existe ; le panel web n'est pas encore implémenté. Cet audit n'est pas une
certification exhaustive de toutes les commandes ni un test sur un serveur Discord.

### Vue d'ensemble et arborescence actuelle

```text
index.js                 Entrée de compatibilité vers src/index.js
start.bat                Installation et démarrage Windows
package.json             Node >=20, modules ESM, discord.js et dotenv
package-lock.json        Versions verrouillées
.env.example             DISCORD_TOKEN, CLIENT_ID, GUILD_ID
.gitignore               Exclusion des secrets, données et dépendances
deploy-commands.js       Enregistrement des commandes sur GUILD_ID
README.md                Installation, fonctionnement et passation
scripts/check*           Contrôles commandes, composants et services
src/index.js             Client Discord, routage, événements et démarrage
src/commands/            Commandes slash de modération et utilitaires
src/handlers/            Chargement, boutons, menus et formulaires
src/services/            Automod, sécurité, accueil, rôles, vocal, compteur
src/systems/config/      Registre, rendu, sessions et interactions /config
src/config.js            Métadonnées, validation, cache et notifications
src/store.js             Lecture et remplacement atomique de fichiers JSON
src/db.js                Accès aux tickets, sanctions et autres données
src/permissions.js       Contrôles administrateur, staff et staff tickets
src/respond.js           Réponses et erreurs d'interaction
src/logger.js            Acheminement des logs Discord
src/logDefaults.js       Catalogue des événements journalisables
src/embeds.js             Présentation des messages
src/*Ui.js               Interfaces Discord tickets, aide et suggestions
src/ticketForms.js       Formulaires de tickets
src/ticketClose.js       Fermeture et transcription des tickets
src/warnSystem.js        Sanctions selon les avertissements
src/raidmode.js          Verrouillage lié au mode raid
data/                    Données runtime locales, ignorées par Git
```

Fonctionnalités présentes dans les sources : modération, avertissements, notes,
blacklist, tickets, suggestions, sondages, giveaways, règles, logs, anti-raid,
automod, accueil, autorôle, rôle lié au statut et compteur de membres.
Les paramètres sont définis par `CONFIG_KEYS` dans `src/config.js` : salons,
rôles, seuils, messages, couleurs, activation de services et événements de logs.
Leur présence dans les sources ne garantit pas leur validation en conditions réelles.

### Ce qu'il faut conserver

- Stack Node.js ESM et commandes séparées avec contrat `data` / `execute`.
- Routeur d'interactions centralisé et helpers de réponse.
- Métadonnées de configuration, notifications de changement et contrôle admin.
- Écriture JSON par fichier temporaire puis renommage.
- Scripts de vérification existants, à isoler des données de production.

### Défauts confirmés par lecture du code

1. **Haute priorité — faux succès de modération.** `commands/ban.js`,
   `mute.js` et `unmute.js` absorbent les erreurs Discord avant d'annoncer
   une réussite. Propager les échecs et ne journaliser le succès qu'après confirmation.
2. **Haute priorité — stockage en erreur.** `readStore` renvoie un fallback
   après une erreur de lecture ou de parsing. Une écriture ultérieure peut
   remplacer les données originales ; `getConfig` écrit dès son initialisation.
   Distinguer fichier absent, corruption et accès refusé ; arrêter les mutations
   en cas de corruption et prévoir sauvegarde/restauration.
3. **Haute priorité — isolation serveur absente.** Configuration globale et
   avertissements indexés par utilisateur sans guilde. Le routeur ne filtre pas
   `GUILD_ID`. Le déploiement limité à une guilde ne constitue pas un contrôle
   runtime. Imposer une guilde unique ou isoler toutes les données par guilde.
4. **Validation incomplète.** `Boolean('false')` vaut vrai ; `saveConfig`
   contourne `validateConfigValue`. Les paramètres automod imbriqués ne sont
   que partiellement validés. Centraliser une validation stricte avant écriture.
5. **Mute sans durée incohérent.** La commande transmet `null` et journalise
   « Permanent ». Définir une durée explicite valide et tester ce comportement.
6. **Permissions à renforcer.** La modération utilise le rôle staff global ;
   ajouter une politique explicite par action et les contrôles de hiérarchie
   de l'opérateur et du bot avant toute sanction.
7. **Cycle de vie incomplet.** `src/index.js` journalise `uncaughtException`
   mais poursuit l'exécution ; aucun arrêt SIGINT/SIGTERM centralisé trouvé.
8. **Tests non isolés.** Certains scripts sauvegardent puis modifient les JSON
   de `data/` avant restauration : ne pas les lancer contre un bot actif.
9. **Chargement fragile.** Les chemins des commandes dépendent de `process.cwd()`
   dans le chargeur et le déploiement ; utiliser des URLs relatives au module.

### Architecture proposée avant refactorisation

Conserver les commandes existantes et migrer progressivement :

```text
src/app/                 Composition, environnement, démarrage et arrêt
src/discord/events/      Adaptateurs des événements Discord
src/commands/            Adaptateurs fins des commandes existantes
src/services/            Règles métier partagées entre Discord et le panel
src/config/              Schémas stricts et service de configuration
src/storage/             Repositories, migrations et sauvegardes
src/web/                 Serveur HTTP, authentification et API
src/web/public/          Interface du panel
tests/                   Tests isolés et scénarios de régression
```

Première cible : un processus hébergeant le bot et le panel, avec un service
de configuration commun ; éviter deux caches indépendants écrivant les mêmes
JSON. Prévoir SQLite transactionnel et une migration sauvegardée des JSON,
avec clés de guilde explicites. Le choix du pilote reste à vérifier avant ajout.

Le panel prévu utilisera OAuth2 Discord côté serveur, sessions expirantes,
cookies HttpOnly/Secure en production, protection CSRF et vérification des
droits de guilde côté serveur à chaque mutation. Il exposera modules, salons,
rôles, paramètres, état et logs paginés avec rétention et masquage des secrets.
Le navigateur ne recevra jamais le token du bot. Ce sont des exigences de
conception, pas des fonctionnalités déjà livrées.

### Installation et validation à cette étape

Les instructions existantes ci-dessous restent applicables : `npm ci`, copier
`.env.example` vers `.env`, renseigner les trois variables, `npm run deploy`,
puis `npm start`. Sous PowerShell : `Copy-Item .env.example .env`.
Aucune variable ni commande de lancement du panel n'existe encore.

Validation de cette intervention : inventaire des fichiers, lecture ciblée
des points d'entrée, stockage, configuration, permissions et modération,
recherche transversale des erreurs absorbées et contrôles de guilde.
Pas de connexion Discord, pas de déploiement, pas de lecture du token réel,
pas d'exécution des scripts touchant `data/`, pas d'audit des vulnérabilités
des versions verrouillées à ce stade.

### Changelog et suite

- 2026-12-12 : ajout de cette passation ; aucun changement métier.
- Décision : conserver les composants utiles et refactoriser par étapes.
- À terminer : revue détaillée de chaque commande/service et des dépendances,
  tests isolés, corrections prioritaires et politique mono/multiguilde.
- Ensuite : stockage transactionnel, extraction des événements, panel sécurisé,
  tests d'accès et synchronisation, documentation de lancement et validation
  sur une guilde de test avant utilisation réelle.

Bot Discord utilitaire en Node.js / discord.js v14.

## Prérequis

- Node.js 20 ou plus
- Un bot Discord avec les intents privilégiés activés :
  - `Server Members Intent`
  - `Message Content Intent`
  - `Presence Intent`

## Installation

```bash
npm ci
cp .env.example .env
```

Remplis `.env` :

```env
DISCORD_TOKEN=ton_token
CLIENT_ID=ton_client_id
GUILD_ID=ton_guild_id
```

Démarre le bot :

```bash
npm start
```

Si ton hébergeur lance directement `node index.js`, un fichier `index.js` à la racine redirige vers `src/index.js`.

Enregistre les slash commands sur la guilde :

```bash
npm run deploy
```

## Configuration

L’assistant universel parcourt toutes les clés une par une avec possibilité de passer :

```text
/config wizard
```

Boutons disponibles à chaque étape : **Modifier**, **Passer**, **Passer tout**.

## Données

Le dossier `data/` est ignoré par Git : il contient la configuration et les données runtime (warns, tickets, giveaways, etc.).

Garde-le persistant sur l’hébergeur et ne l’écrase pas lors d’une mise à jour.

## Mise à jour

```bash
git pull
npm ci
pm2 restart alln-utils
```

Si les slash commands ont changé :

```bash
npm run deploy
```

## Vérifications

```bash
node --check src/index.js
npm run check
```
