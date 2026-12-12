# Lot B — Accès

Dans Rôles automatiques, ouvrir État des modules, Vérification, Rôles ou Statuts. Modules désactivés à la livraison. Les réglages sont servis par le bot via /api/access et /api/state. Les anciennes règles restent indépendantes. Les tests intégrés utilisent un serveur Discord simulé. Voir la branche bot pour SETUP.md, CHANGELOG.md et COMMANDES.md.

# Lot A — Publications et accueil

Configuration contient les réglages, les accès, les demandes et la sauvegarde. Publications contient la diffusion avancée. Déployer avec le bot du lot A. Les tests intégrés sont dans le dépôt de développement.

# ALLN LEAK

## Interface Publications — 12 décembre 2026

Bandeau topographique, trames monochromes et formulaire responsive. Motifs dans public/rounded.css et tracé dans public/signal.js. Préférence de mouvement réduit prise en charge. Build et quatre tests Playwright validés en local. Les autres pages restent à décliner.
 — site et panel

Branche `web` du dépôt [Alln13k/Alln-Leak](https://github.com/Alln13k/Alln-Leak).
Le bot permanent est développé sur la branche `bot` et destiné au VPS Oracle.
`main` conserve le monorepo et les parcours d’intégration bot/panel.

## Architecture

```text

public/                   catalogue, panel et scripts navigateur
    fonts/                  polices auto-hébergées et licences
    rounded.css             Manrope grasse, verre arrondi, reflets et tilt 3D
api/control.js            proxy privé avec authentification administrateur
api/catalog.js            lecture publique limitée aux ressources publiques
lib/upstream.js           validation et appels HTTP vers le bot
tests/proxy.test.js        autorisation et filtrage du proxy
build.mjs                 copie des ressources vers dist/
server.mjs                serveur de développement
vercel.json               build, sortie et en-têtes de sécurité
.env.example              variables documentées sans secrets
docs/DESIGN.md              direction artistique et réglages d’animation
docs/VERCEL.md              configuration de déploiement
docs/VERIFICATION.md        historique et limites des vérifications
.github/workflows/ci.yml    build et tests du proxy à chaque push
package.json               raccourcis depuis la racine
README.md                  passation de cette branche
```

## Fonctions et interface

Publication et gestion des ressources : liens, descriptions, tags/catégories,
aperçu Discord, visibilité publique/privée, modification, archivage, suppression.
Gestion des commandes personnalisées, paramètres et règles de rôles automatiques.
La logique et les permissions restent contrôlées par l’API du bot.

Le panel utilise Manrope en gras, des panneaux arrondis, un verre sombre flouté,
des reflets et un suivi 3D discret. Le formulaire ne tourne pas pendant la saisie.
Le mouvement réduit désactive les animations et le mobile allège les effets.
Les réglages CSS sont au début de public/rounded.css.

## Installation et environnement

```sh
git clone --branch web --single-branch https://github.com/Alln13k/Alln-Leak.git
cd Alln-Leak
cp .env.example .env.local
npm test
npm run build
npm run dev
```

Node 22. Le serveur local lit .env.local. Variables serveur : `BOT_API_URL`
(URL HTTPS du VPS), `BOT_API_SECRET` (identique au bot), `PANEL_ADMIN_KEY`
(clé privée distincte d’administration). `BOT_API_ALLOW_LOCAL_HTTP=true` est réservé
au développement local. Ne jamais utiliser un préfixe public pour ces variables.
La clé administrateur ne remplace pas un futur OAuth multi-utilisateur.

## Vercel

- Projet : `alln-leak-panel`, équipe `mrfayzlis-projects`.
- Production Branch : `web` ; Root Directory : vide (racine du dépôt).
- git.deploymentEnabled autorise uniquement web (autres branches désactivées).
- Framework : Other ; Build : `npm run build` ; Output : `dist` ; Node : 22.x.
- Les secrets existants sont conservés. BOT_API_URL sera renseigné après le VPS.
- [Site](https://alln-leak-panel.vercel.app),
[panel](https://alln-leak-panel.vercel.app/admin.html).

Un push sur web déclenche le déploiement. Aucun bot permanent ne tourne sur Vercel.
Voir [docs/VERCEL.md](docs/VERCEL.md). Sans BOT_API_URL, les API affichent une
indisponibilité explicite (503), aucune donnée fictive en production.

## Journal et suite

- 12 décembre 2026 : code déplacé à la racine de la branche web à la demande du
  propriétaire : public/, api/, lib/, tests/, build.mjs, server.mjs et vercel.json.
  Script npm test ajouté au package du site ; CI et .vercelignore adaptés.
  Vercel utilise désormais la racine du dépôt, branche de production web.
  Les variables sensibles existantes sont conservées. Les contrats API et le
  rendu restent identiques. README et guide Vercel mis à jour avec les chemins.
- Migration vérifiée : test du proxy et build réussis dans un export autonome.
  Code web 2fdb9aa en production READY, domaine stable vérifié à 13 h 45 (Paris) :
  18 contrôles réussis, aucune erreur JavaScript. Rapport dans
  docs/live-verification.json. Les 503 API attendent le raccordement du bot Oracle.
- Même intervention : coins arrondis, Manrope grasse auto-hébergée, liquid glass,
flottement et tilt 3D ; contrôle desktop/mobile et mouvement réduit dans main.
- À faire : installer le bot Oracle depuis la branche bot, définir BOT_API_URL,
redéployer puis valider les parcours réels Discord. Les captures historiques
utilisent des fixtures ; elles ne prouvent pas que le VPS est connecté.
- Pour la suite : modifier cette branche et actualiser ce README à chaque lot.
Ne pas fusionner la branche bot dans web ; conserver les contrats API compatibles.
