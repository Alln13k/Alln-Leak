# ALLN LEAK — bot Discord

Branche `bot` du dépôt [Alln13k/Alln-Leak](https://github.com/Alln13k/Alln-Leak).
Le site et le panel sont développés sur la branche `web` et hébergés sur Vercel.
`main` conserve le monorepo historique et les tests d’intégration croisés.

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

- 12 décembre 2026 : code déplacé à la racine de la branche bot à la demande du
  propriétaire. src/, scripts/, tests/, package.json, package-lock.json et
  .env.example sont directement accessibles. Ajout du script npm test au package
  du bot ; CI, guide Oracle et commandes PM2 adaptés aux chemins racine.
  vercel.json désactive les déploiements du bot. Les fichiers .env locaux ne sont
  ni déplacés ni versionnés ; les secrets de Vercel restent inchangés.
- Vérification précédente : 10 tests et 27 commandes validés. La migration des
  chemins est vérifiée à nouveau dans un export autonome avant publication.
- À faire : installer le bot sur Oracle, renseigner Discord et le salon cible,
activer les intents nécessaires, vérifier les permissions et relier BOT_API_URL.
- Pour les prochaines modifications, utiliser cette branche et mettre à jour ce
README. Ne pas fusionner web dans bot ; l’intégration utilise l’API HTTP.
