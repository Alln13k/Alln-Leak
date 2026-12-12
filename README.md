# ALLN LEAK

## Hébergement du bot sur Wispbyte

Le propriétaire remplace l’installation Oracle prévue par son serveur Wispbyte
« Alln UTILS » (4fed8be9, gratuit). Le MCP confirme la liaison GitHub vers la
branche bot à la racine, avec npm ci puis npm run build. Une commande build de
validation syntaxique est ajoutée au bot pour rendre ce pipeline exécutable.
Le point d’entrée index.js à la racine importe src/index.js : pas de PM2 dans le
conteneur Wispbyte, un seul processus géré par l’hébergeur. Node 22 recommandé.
docs/WISPBYTE.md documente le lancement, les variables et les limites observées.
Les variables locales valides seront transférées par les setters .env du MCP,
sans secret dans Git ni dans la documentation. LEAK_CHANNEL_ID n’est pas encore
configuré. L’API reste en écoute locale jusqu’à disposer d’un accès HTTPS validé.
Le serveur est actuellement éteint ; le premier démarrage d’un serveur gratuit
nécessite l’action du propriétaire dans la console Wispbyte.
Le build local valide 81 fichiers JavaScript. Les clés DISCORD_TOKEN, CLIENT_ID,
GUILD_ID, BOT_API_SECRET et NODE_ENV sont confirmées présentes dans le .env distant
(valeurs masquées). L’accès MCP gratuit est actif ; la console et les fichiers
sont autorisés, les réglages de startup ne sont pas exposés par cette connexion.
Le salon unique 📦・leak (1574921780727128214) a été retrouvé via Discord et
configuré dans les .env local et distant. L’identité Alln UTILS correspond au
CLIENT_ID ; les 27 commandes ont été enregistrées sur le serveur configuré.
Code publié sur bot : 3246698b0e5872255cbcd6f3ef3552a259c439cc. Wispbyte l’a
mis en file jusqu’au 12 décembre à 14 h 13 min 48 s (Paris), limite horaire.
Le .env distant contient aussi BOT_API_HOST=127.0.0.1 et BOT_API_PORT=3001.
Le MCP confirme 8 variables distantes renseignées ; Discord confirme les trois
intents privilégiés (membres, présence, contenu des messages). La CI bot 48978075581
est verte : build, tests et vérifications. Aucune connexion effective depuis
Wispbyte n’est annoncée avant observation du démarrage dans ses logs.
À 14 h 14 (Paris), Wispbyte confirme le code 3246698 récupéré : src/, scripts/,
index.js, package.json et package-lock.json sont sur le serveur, à la racine.
Le .env conserve ses 8 variables après le transfert GitHub. Le déploiement est
waiting, install/build en attente du premier Start manuel ; live_commit reste nul.

## Correction : code à la racine des branches dédiées

La demande suivante remonte le contenu de bot/ à la racine de `bot`, et web/
à la racine de `web`. Chaque branche conserve son historique et un README adapté.
Sur bot : src/, scripts/, tests/, package.json, .env.example et ecosystem.config.cjs.
Sur web : public/, api/, lib/, tests/, package.json, build.mjs et vercel.json.
Vercel doit désormais utiliser Production Branch `web` et Root Directory vide
(racine du dépôt). Build `npm run build`, sortie `dist`, Node 22.x.
Les sections suivantes conservent la chronologie de la séparation initiale.
`scripts/flatten-branches.mjs` réalise la migration avec un index Git temporaire,
sans déplacer les secrets locaux ni toucher au checkout main. Il refuse de
réexécuter la migration sur une branche déjà à la racine. Les README et les CI
sont adaptés dans le même commit que les déplacements. Le guide Oracle utilise
maintenant `npm ci`, `.env` et `pm2 start ecosystem.config.cjs` depuis la racine bot.
Les tests et le build de chaque export seront exécutés avant publication.

Migration publiée : bot `3385e94`, web `2fdb9aa`. Exports sans dossier enveloppe
vérifiés : 10 tests bot, 27 commandes et contrôles isolés valides ; test du proxy
web et build réussis. Vercel confirme rootDirectory=null (racine), production web.
Le vercel.json racine de main désactive les déploiements de la sauvegarde, car son
ancien agencement monorepo ne correspond plus aux réglages de production.
Production READY : alln-leak-panel-a08goxjuq-mrfayzlis-projects.vercel.app,
code web 2fdb9aa. Domaine stable contrôlé à 13 h 45 (Paris) : 18 contrôles
réussis, aucune erreur JavaScript. Rapport et captures live actualisés.
Les API 503 restent attendues jusqu’au raccordement du bot Oracle.

## Branches de travail séparées

À la demande du propriétaire, `bot` et `web` deviennent les branches dédiées.
`main` conserve le monorepo et ses tests d’intégration comme sauvegarde.
Les dossiers conservent leurs noms : `bot/` sur la branche bot, `web/` sur web.
Chaque branche reçoit un README autonome et un workflow de vérification adapté.
Vercel doit utiliser la branche de production `web` et Root Directory `web`.
Les secrets locaux ne sont ni copiés ni ajoutés aux commits.

`scripts/split-branches.mjs` construit les deux branches depuis un commit propre,
sans modifier le checkout ni écraser une branche existante. Les modèles de
passation se trouvent dans `docs/branches/`. Ne pas relancer ce découpage pour
synchroniser des branches ayant ensuite évolué séparément : travailler directement
sur la branche concernée. Les tests croisés bot/panel restent dans main.
Le nettoyage du découpage vérifie le chemin absolu de son répertoire temporaire.

Branches publiées : bot `54d7e2d`, web `fc774f8` (points de séparation).
Leurs workflows GitHub sont verts : 48974033511 (bot), 48974032778 (web).
Des exports isolés passent 10 tests bot + vérifications des 27 commandes,
et 1 test de proxy web + build. Les 4 parcours Chromium passent (25,3 s).
Vercel confirme Production Branch `web`, Root Directory `web` ; les secrets
existants restent en place. La configuration Git n’autorise que web à déclencher
un déploiement. La branche bot contient uniquement un garde-fou
`web/vercel.json` désactivant Vercel, sans code du site. Un premier aperçu bot
avait échoué faute de site avant l’ajout de ce garde-fou ; la production est intacte.

Production vérifiée le 12 décembre 2026 à 13 h 28 (Paris) : commit web `04bd665`,
déploiement READY `alln-leak-panel-cmzfsd71z-mrfayzlis-projects.vercel.app`.
Le domaine stable passe les 18 contrôles HTTP/navigateur, sans erreur JavaScript.
Captures live actualisées dans docs/screenshots/ et rapport docs/live-verification.json.
Les API 503 restent attendues tant que le bot Oracle n’est pas raccordé.

## Ajustement visuel — verre arrondi et texte gras

Nouvelle demande : panneaux liquid glass arrondis, typographie plus grasse et
effets 3D. Une couche rounded.css conserve la structure existante, la palette
sombre et les contrats métier. Manrope auto-hébergée remplace la typo de lecture
et des titres pour des formes plus douces ; les métadonnées gardent leur police.
Le décodage/glitch est désactivé au profit de transitions fluides. Les quatre
parcours Chromium passent et les captures desktop/mobile sont inspectées.

`web/public/rounded.css` ajoute des rayons 24–30 px, flou d’arrière-plan, reflets
et ombres superposées. Les cartes et l’aperçu utilisent le suivi 3D existant ;
l’aperçu flotte doucement au repos. Les formulaires cessent de tourner pendant
la saisie. Le mobile réduit les effets et prefers-reduced-motion les désactive.

Les contrôles navigateur suivent Manrope chargée, titres ≥750, coins arrondis,
backdrop-filter et véritable réponse du tilt au pointeur. Le mouvement réduit
doit ramener l’aperçu à une transformation nulle.

Le survol de test suit la position de l’aperçu animé après le défilement ;
le contrôle exige ensuite un angle réel non nul et son annulation en mode réduit.

## Direction artistique — Signal & Bruit

Nouvelle passe visuelle : palette noir/blanc, grille et typographie Syne (titres),
Inter (lecture), IBM Plex Mono (labels/index/boutons). Les contrats métier restent
inchangés. Le fichier glass.css garde son URL pour compatibilité mais reçoit le
nouveau design plat. Décodage et glitch limités aux textes d’interface, avec texte
accessible préservé et mouvement réduit respecté. Les quatre tests navigateur et
le build passent ; la version b3198b2 est déployée en production sur Vercel.

Les polices sont auto-hébergées avec leurs licences. Le style plat remplace les
aurores colorées et les panneaux floutés ; les URLs/classes existantes sont conservées.

`web/public/signal.js` ajoute le décodage via un calque aria-hidden sans remplacer
le texte accessible, glitches rares, curseur/réticule et horloge réelle. Aucun
appel API ni état métier modifié. Pas de WebGL ; le fond est typographique/CSS.

Contrôle d’accessibilité : les crochets sont dessinés en bordures CSS, sans texte
ajouté au nom accessible des boutons. Les tranches de glitch sont aria-hidden.

Un scénario dédié vérifie les familles de polices réellement chargées, la palette
et les noms accessibles. Les labels de navigation restent visibles dans le dock,
y compris avec leurs wrappers de décodage. Le vérificateur live suit les nouveaux assets.

Résultat de la passe : quatre scénarios Chromium réussis, captures desktop/mobile
inspectées. Les formulaires, commandes, rôles, configuration et confirmations
conservent leurs parcours. Le fond typographique se désactive avec
--background-mark-opacity:0 ; --glitch-intensity:0 coupe les glitches.

Production vérifiée pour b3198b2 : 16 contrôles HTTP/Chromium réussis, trois polices
chargées, aucune erreur JavaScript. CI :
https://github.com/Alln13k/Alln-Leak/actions/runs/48972057917.
Le rapport live et les captures de production ont été actualisés. Le raccordement
au VPS reste inchangé et à réaliser suivant le guide Oracle.

Le .vercelignore racine exclut explicitement bot/, tests, données et .env des
envois CLI. Déployer depuis la racine avec --project alln-leak-panel ; depuis
web/, le Root Directory configuré produirait un chemin web/web incorrect.

Le manifeste d’envoi est contrôlé avant déploiement : aucune donnée .omx, aucun
bot et aucun .env ; web/package.json est conservé explicitement pour le build.

Guides de déploiement : [Oracle Free et PM2](docs/ORACLE.md),
[Vercel et variables serveur](docs/VERCEL.md). La passe visuelle conserve les
contrats métier ; l’intensité zéro est acceptée pour désactiver tilt/magnétisme.

Design et réglage des effets : [Liquid glass arrondi](docs/DESIGN.md).

Preuves et limites des contrôles : [Vérification](docs/VERIFICATION.md).
Captures : [desktop](docs/screenshots/panel-desktop.png),
[mobile](docs/screenshots/panel-mobile.png).

Monorepo du bot Discord et du catalogue/panel web. **Seul `web/` est déployé sur
Vercel.** Le bot est prévu pour un processus permanent sur Oracle Free ; son
installation sur le VPS sera réalisée ensuite par l’administrateur.

## État de livraison

Production Vercel prête pour la refonte monochrome `b3198b2` :
https://alln-leak-panel.vercel.app — panel :
https://alln-leak-panel.vercel.app/admin.html. Les routes et assets sont soumis à
la vérification HTTP/Chromium par `scripts/verify-live.mjs` ; rapport dans
docs/live-verification.json, captures live dans docs/screenshots/. Contrôles HTTP
et Chromium réussis : pages/assets 200, polices chargées, aucune erreur JavaScript,
réponses API 503 maîtrisées en attendant le VPS. La CI GitHub Linux est verte.

- Dépôt : https://github.com/Alln13k/Alln-Leak, branche `main` ; code livré au
  commit `ac4d752` après le bloc initial `ee205eb`. Les preuves sont versionnées.
- Vercel : projet `alln-leak-panel`, équipe `mrfayzlis-projects`, lié au dépôt,
  root `web`, framework Other, build `npm run build`, sortie `dist`, Node 22.x.
- Secrets BOT_API_SECRET et PANEL_ADMIN_KEY générés/conservés localement dans les
  fichiers ignorés et configurés comme secrets de production Vercel après
  autorisation explicite. Aucune valeur n’est imprimée dans les logs.
- BOT_API_URL sera configuré après l’installation du bot et du HTTPS sur le VPS.
  Le panel affiche l’indisponibilité réelle tant que ce raccordement manque.
- Socle bot validé : 11 tests bot/API/proxy et six contrôles historiques. La passe
  monochrome ajoute un contrôle typographique aux trois parcours Chromium existants.

## Arborescence

```text
bot/
  src/index.js                 Environnement, signaux et erreurs fatales
  src/application.js           Composition client, interactions et services
  src/environment.js           Chargement bot/.env indépendant du cwd
  src/scope.js                 Isolation stricte par GUILD_ID
  src/commands/                27 commandes, dont /leak et /action
  src/handlers/                Boutons, formulaires, menus et chargement
  src/services/leaks.js         Publications et synchronisation Discord
  src/services/roleRules.js     Six conditions automatiques et réconciliation
  src/services/customCommands.js Réponses textuelles avec contrôle d’accès
  src/services/panelConfig.js   Configuration partagée et validation Discord
  src/services/moderationAccess.js Permissions, hiérarchie et sanctions
  src/services/audit.js         Journal borné sans secrets ni corps de requête
  src/services/                Accueil, compteur, automod, sécurité et vérification
  src/systems/config/          Assistant Discord /config
  src/api.js                   API privée du VPS
  src/config.js                Métadonnées et validation centralisées
  src/store.js                 Stockage JSON atomique, corruption bloquante
  src/db.js                    Données des modules historiques
  src/logger.js                Acheminement des logs Discord
  scripts/check-isolated.mjs   Contrôles dans une copie temporaire
  scripts/                    Contrôles historiques
  tests/                      Tests isolés bot/API/runtime/rôles/proxy
  ecosystem.config.cjs        PM2, une instance, arrêt 12 s
  .env.example               Modèle de configuration VPS
web/
  public/index.html           Catalogue public
  public/catalog.js          Recherche, catégories, tags et pagination
  public/admin.html          Panel administrateur
  public/app.js              Formulaires et interactions d’administration
  public/style.css           Styles responsive partagés
  public/glass.css           Identité monochrome (URL conservée) et tokens
  public/rounded.css         Verre arrondi, typo grasse et animations 3D
  public/effects.js          Animations, confirmations et accessibilité
  public/signal.js           Décodage accessible, glitch rare, réticule et horloge
  public/fonts/              Polices WOFF2 locales et licences
  api/control.js             Proxy privé authentifié
  api/catalog.js             Façade publique filtrée
  lib/upstream.js            Validation HTTPS de la destination
  server.mjs                 Serveur local utilisant les vrais handlers
  build.mjs                  Génération de dist/
  vercel.json                Build et en-têtes de sécurité
  .env.example               Modèle des variables Vercel
scripts/prepare-secrets.mjs   Préparation des secrets sans affichage
tests/e2e/                   Vraies API, stockage temporaire et Discord simulé
playwright.config.js         Parcours Chromium
.github/workflows/ci.yml      Vérifications Linux/Node 22
docs/HISTORY.md              Historique des interventions précédentes
```

## Fonctionnalités

Publications : création/édition, catégories, tags, lien HTTPS, aperçu Discord,
recherche, archivage/restauration et suppression. Visibilité `members` par défaut ;
seules les publications `public` non archivées apparaissent sur le site.

Rôles : statut personnalisé, nom d’activité, présence, tag de guilde, rôle source
ou boost ; contrôle au démarrage, aux événements et toutes les cinq minutes.
Les données absentes ne retirent pas les rôles. Le tag nécessite une lecture REST
avec cache de 60 s ; Discord ne garantit pas sa notification en temps réel.
Une règle désactivée/supprimée conserve les rôles attribués. Chaque rôle cible doit
être indépendant et attribuable. Les règles actives du panel ont priorité sur
l’ancien watcher de statut pour un même rôle cible.

Commandes personnalisées : `/action nom:...`, réponses textuelles, variables
`{user}` et `{server}`, accès everyone/staff/admin, activation et réponse éphémère.
Aucun code utilisateur n’est exécuté. Les modules historiques utiles restent présents.

Configuration et audit : contrôles de types, salons/rôles de la guilde, paramètres
partagés entre Discord et le panel, 200 derniers événements sans contenu sensible.
Authentification par clé administrateur partagée gardée en mémoire du navigateur.

## Installation locale

Node 22 et npm :

```sh
npm ci
npm --prefix bot ci
cp bot/.env.example bot/.env
cp web/.env.example web/.env.local
node scripts/prepare-secrets.mjs
npm run build
npm test
npm run check
npx playwright install chromium
npm run test:e2e
```

Sous PowerShell, `Copy-Item` remplace `cp`. Renseigner les identifiants Discord
réels avant `npm run deploy` puis `npm start`. Ne pas remplacer un `.env` existant.
`npm run dev` sert le site à http://127.0.0.1:4173. Pour une API locale, utiliser
BOT_API_URL=http://127.0.0.1:3001 et BOT_API_ALLOW_LOCAL_HTTP=true dans .env.local ;
cette exception est refusée en production.

## Environnement et sécurité

Bot : DISCORD_TOKEN, CLIENT_ID, GUILD_ID, LEAK_CHANNEL_ID ; BOT_API_SECRET active
l’API ; BOT_API_HOST=127.0.0.1, BOT_API_PORT=3001, BOT_DATA_DIR facultatif.
Intents membres, présences et contenu des messages à activer dans Discord.
Le rôle du bot doit être au-dessus de ses rôles cibles. Ne pas lui donner un token
utilisateur. Aucun secret n’est versionné.

Web/Vercel : BOT_API_URL (HTTPS du VPS), BOT_API_SECRET identique au bot et
PANEL_ADMIN_KEY distinct. La clé du panel est dans le fichier local ignoré
`web/.env.local` ; ne jamais la partager dans Git ou une capture.

Stockage : une seule instance PM2. Sauvegarder bot/data/ ou BOT_DATA_DIR. Les JSON
vides/corrompus bloquent les lectures au lieu d’être écrasés par des defaults.
Discord et le disque ne constituent pas une transaction distribuée : vérifier
les logs et le message si une panne disque intervient pendant une publication.

## API

Toutes les routes VPS nécessitent `Authorization: Bearer BOT_API_SECRET`.

| Route | Méthode | Objet |
|---|---|---|
| /api/state | GET | État, publications, commandes, règles, configuration, audit |
| /api/leaks | GET | Recherche q/category/tag/archived/page/limit |
| /api/leaks | POST | action create/edit/archive/restore/delete |
| /api/catalog | GET | Catalogue public uniquement |
| /api/rules | GET/POST | Lecture et remplacement des règles |
| /api/commands | GET/POST | Lecture et remplacement des commandes |
| /api/config | GET/POST | Schéma, valeurs et patch validé |
| /api/audit | GET | Journal, filtres action et limit |

POST : Content-Type application/json, maximum 32 Kio. Limite de 240 requêtes/minute
par adresse réseau directe. Le proxy doit aussi limiter les tentatives publiques.
Les erreurs portent un identifiant de requête, jamais les secrets.

## Déploiements

Oracle Free : installer Node 22, cloner le dépôt, `npm --prefix bot ci`, renseigner
`bot/.env`, `npm run deploy`, puis `pm2 start bot/ecosystem.config.cjs`, `pm2 save`
et `pm2 startup`. L’application gère SIGINT/SIGTERM et les erreurs fatales ; PM2
relance les sorties et discord.js gère la reconnexion Gateway.

Exposer l’API privée via un reverse proxy HTTPS (Caddy :
`api.votre-domaine.fr { reverse_proxy 127.0.0.1:3001 }`). Ouvrir 80/443 dans
l’ingress Oracle et le pare-feu, garder 3001 fermé publiquement. Configurer ensuite
BOT_API_URL dans Vercel et redéployer le panel. Les instructions détaillées sont
dans [ORACLE.md](docs/ORACLE.md) et [VERCEL.md](docs/VERCEL.md).

Vercel : root `web`, framework Other, build `npm run build`, sortie `dist`, Node
22.x. Le projet est déjà lié à GitHub/main ; aucun daemon du bot n’est envoyé dans
ce déploiement. Les réglages de build proviennent de web/vercel.json.

## Changelog de la passe

- Signal & Bruit remplace Liquid Glass sur le panel : noir/blanc, surfaces planes,
  grille et Syne/Inter/IBM Plex Mono. Aucun fichier du bot ni API modifiés.
- Décodage accessible, glitch rare et réticule ; arrière-plan CSS sans WebGL.
- Les réglages de la nouvelle direction sont dans docs/DESIGN.md ; les notes
  Liquid Glass ci-dessous constituent l’historique de la livraison précédente.

- Code et refonte poussés ; production Vercel READY pour ac4d752, deux fonctions
  web uniquement. Rapport live : 14 contrôles réussis, aucune erreur JavaScript.
- CI GitHub réussie : https://github.com/Alln13k/Alln-Leak/actions/runs/48970188974.
- Captures de production ajoutées ; aucune installation du bot sur le VPS.
- Prochaine étape d’exploitation : suivre ORACLE.md et renseigner BOT_API_URL,
  puis vérifier les actions avec un vrai salon/rôle de test. Cette étape est
  explicitement différée à l’installation Oracle demandée par l’administrateur.

Intégration finale du bot : les clés sécurité/automod ajoutées sont exposées dans
le registre Discord et le panel ; les listes de rôles sont éditables en JSON.
Les paramètres opérationnels de verrouillage restent dans /raidmode pour préserver
leurs snapshots. Le reste des métadonnées est partagé entre les deux interfaces.

Le panel conserve ses contrats HTML et reçoit un contrôleur visuel séparé :
mesh/grain SVG, indicateur de navigation, confirmations dialog accessibles,
toasts, compteur animé, aperçu animé et interactions de pointeur centralisées.

Les confirmations natives sont remplacées par une modal glass. Les annulations
ne déclenchent aucun appel API ; le texte reste échappé. Les interactions de
chargement et navigation utilisent des hooks visuels avec fallback sans animation.

Tokens de réglage dans glass.css : --mesh-opacity, --mesh-duration, --glass-blur,
--glass-distortion, --spotlight-opacity, --tilt-max et --magnetic-distance.
Animations désactivées en prefers-reduced-motion, interactions 3D limitées au
pointeur fin et rendu simplifié sur appareils à faible mémoire.

Polices Space Grotesk et Inter auto-hébergées dans web/public/fonts/ avec leurs
licences OFL. Le build et le serveur local servent les nouveaux assets visuels.
Les parcours navigateur utilisent la nouvelle modal, y compris son annulation.

Après inspection desktop : limite du magnétisme corrigée pour éviter un décalage
après défilement, notifications identiques regroupées, contraste des champs accru.
Un troisième scénario vérifie le dock mobile connecté, tous les onglets et le
mode mouvement réduit. La sidebar reste ancrée à la fenêtre et indépendante du contenu.

Refonte visuelle demandée : couche `web/public/glass.css` et contrôleur
`effects.js`, ajoutés sans changer les IDs ni les routes/API des formulaires.
Fond aurora CSS, grain SVG, verre avec distorsion limitée aux reflets, spotlight,
tilt/magnétisme adaptés au pointeur, transitions, modal de confirmation et toasts.
Les détails de réglage et les captures seront documentés après validation.

- Monorepo poussé sur GitHub ; projet Vercel créé et relié.
- Runtime scindé, signaux/erreurs fatales, chemins indépendants du cwd et isolation.
- Permissions manuelles/automatiques renforcées ; faux succès supprimés.
- Catalogue public, restauration d’archive, API de recherche et audit dédiées.
- Moteur de rôles avec réconciliation concurrente, validation et diagnostic.
- Tests API/runtime/rôles/Chromium et CI ajoutés.
- Secrets Vercel configurés après autorisation ; URL VPS encore à renseigner.
- Demande suivante intégrée : refonte visuelle Liquid Glass complète, sans changer
  les contrats des formulaires, routes et données. Captures inspectées et parcours
  de régression validés, y compris annulation de confirmation et mouvement réduit.

L’incident de test d’une passe précédente est archivé dans docs/HISTORY.md : footer
local remis à `Alln UTILS`, ancienne valeur exacte inconnue ; sauvegarde locale dans
bot/backups/test-recovery-config.json. Les tests actuels utilisent uniquement des
dossiers temporaires.
