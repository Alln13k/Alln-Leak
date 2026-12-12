# Lot B — Accès

Dans Rôles automatiques, ouvrir État des modules, Vérification, Rôles ou Statuts. Modules désactivés à la livraison. Les réglages sont servis par le bot via /api/access et /api/state. Les anciennes règles restent indépendantes. Les tests intégrés utilisent un serveur Discord simulé. Voir la branche bot pour SETUP.md, CHANGELOG.md et COMMANDES.md.

# ALLN UTILS

Bot discord.js v14. Voir [installation](SETUP.md), [commandes générées](COMMANDES.md) et [journal](CHANGELOG.md).

src/application.js gère les événements. src/commands charge les commandes slash. src/services/leaks.js synchronise les messages. src/modules/catalogue contient réglages, actions, tâches et contrôle des liens. src/modules/accueil produit les messages et cartes. src/api.js dessert le panel. src/store.js conserve les fichiers JSON.

npm run check valide les commandes et les interactions. node --test tests/*.test.js exécute les tests. node scripts/commandes.mjs régénère la liste. Le panel se trouve dans la branche web. Les nouveaux réglages sont dans Configuration et Publications.


# ALLN LEAK — bot Discord

Branche `bot` du dépôt [Alln13k/Alln-Leak](https://github.com/Alln13k/Alln-Leak).
Le site et le panel sont développés sur la branche `web` et hébergés sur Vercel.
`main` conserve le monorepo historique et les tests d’intégration croisés.

## Déploiement actuel : Wispbyte

Serveur « Alln UTILS » (4fed8be9), branche bot synchronisée à la racine à chaque
push. Pipeline : npm ci puis npm run build. Node 22, entrée index.js ou npm start.
scripts/build.mjs contrôle la syntaxe sans démarrer le bot. Wispbyte gère le
processus : pas de PM2 dans ce conteneur. Voir [docs/WISPBYTE.md](docs/WISPBYTE.md).
Le .env est configuré séparément, hors Git ; data/ doit être conservé entre déploiements.
Le premier Start sur le plan gratuit doit être effectué dans la console Wispbyte.
Build local : 81 fichiers validés. Identifiants Discord, secret API et NODE_ENV
transférés dans le .env distant et confirmés présents sans affichage des valeurs.
Les 27 commandes sont enregistrées sur Discord ; le salon 📦・leak est configuré.
Le déploiement du code 3246698 est accepté par Wispbyte mais initialement retenu
par sa limite horaire jusqu’à 14 h 13 min 48 s (Paris).
Le pull est terminé à 14 h 14 : fichiers présents à la racine et .env conservé
avec ses 8 variables. L’installation/build restent en attente du Start manuel
dans la console. Lancement effectif et connexion Discord non encore confirmés.
L’API reste locale tant qu’un endpoint HTTPS n’est pas configuré. Le guide Oracle
ci-dessous reste une alternative ; le déploiement demandé utilise Wispbyte.

## Architecture et fonctionnalités

```text

src/                     commandes, événements, services et API HTTP
scripts/                 vérifications isolées du bot
tests/                   tests Node du bot
deploy-commands.js       enregistrement des commandes Discord
ecosystem.config.cjs     lancement PM2, reprise et arrêt propre
package.json             dépendances et scripts du bot
package-lock.json        versions verrouillées
.env.example             variables sans secrets
docs/ORACLE.md             installation Oracle Free, PM2, HTTPS, sauvegarde
docs/WISPBYTE.md           hébergement actuel, GitHub, .env et démarrage gratuit
.github/workflows/ci.yml   tests et vérifications à chaque push
vercel.json                garde-fou désactivant Vercel ; aucun code du site
README.md                  passation de cette branche
```

Discord.js : administration, publications avec catégories/tags et visibilité,
édition, archivage, suppression, recherche, configuration dynamique, commandes
personnalisées, journal d’audit et règles de rôles automatiques. Les règles suivent
statut/activité, tag serveur lorsque disponible, rôles et boosts. Les permissions,
la hiérarchie des rôles et le périmètre du serveur sont vérifiés côté bot.
La présence exige les intents Discord correspondants ; un champ de profil absent
de l’API ne constitue pas une preuve que le membre porte un tag.

## Installation et lancement

```sh
git clone --branch bot --single-branch https://github.com/Alln13k/Alln-Leak.git
cd Alln-Leak
npm ci
cp .env.example .env
# Renseigner .env puis :
npm test
npm run check
npm run deploy
npm start
```

Node 22 recommandé. Variables : `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`,
`LEAK_CHANNEL_ID`, `BOT_API_SECRET`, `BOT_API_HOST`, `BOT_API_PORT`,
`BOT_DATA_DIR` facultatif. Aucun secret ne doit être commité.
L’API est facultative et exige BOT_API_SECRET pour être activée. Garder son écoute
sur 127.0.0.1 derrière HTTPS. Le secret doit correspondre à celui du projet Vercel.

Sur Oracle Free : suivre [docs/ORACLE.md](docs/ORACLE.md). PM2 exécute
`pm2 start ecosystem.config.cjs`, puis `pm2 save` et `pm2 startup`.
Sauvegarder `data/` avant mise à jour. Le bot n’a pas été installé sur le VPS.

## Panel et synchronisation

Le [panel](https://alln-leak-panel.vercel.app/admin.html) appelle les fonctions
Vercel, qui transmettent les requêtes à l’API du bot avec un secret serveur.
Après installation du VPS, définir BOT_API_URL sur Vercel puis redéployer web.
Le navigateur ne reçoit jamais BOT_API_SECRET. Les tests du proxy web sont sur
la branche web ; les parcours complets bot/panel restent dans main.

## Journal et suite

- 12 décembre 2026 : adaptation au serveur Wispbyte existant et ajout de la
  commande build requise par son pipeline GitHub. .env géré par MCP sans secret
  versionné. Premier démarrage et connexion Discord à vérifier dans les logs.
- 12 décembre 2026 : code déplacé à la racine de la branche bot à la demande du
  propriétaire. src/, scripts/, tests/, package.json, package-lock.json et
  .env.example sont directement accessibles. Ajout du script npm test au package
  du bot ; CI, guide Oracle et commandes PM2 adaptés aux chemins racine.
  vercel.json désactive les déploiements du bot. Les fichiers .env locaux ne sont
  ni déplacés ni versionnés ; les secrets de Vercel restent inchangés.
- Migration vérifiée dans un export autonome : npm ci, 10 tests et contrôles
  isolés des 27 commandes réussis sur le code 3385e94. Aucun bot réel lancé.
- À faire : installer le bot sur Oracle, renseigner Discord et le salon cible,
activer les intents nécessaires, vérifier les permissions et relier BOT_API_URL.
- Pour les prochaines modifications, utiliser cette branche et mettre à jour ce
README. Ne pas fusionner web dans bot ; l’intégration utilise l’API HTTP.
