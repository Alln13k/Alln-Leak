# Preuves de livraison — 12 décembre 2026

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
| UI Liquid Glass sans perte métier | 3 scénarios Chromium ; captures desktop/mobile inspectées |
| Responsive et accessibilité | dock connecté, onglets, mode réduit, annulation de confirmation |
| Déploiement uniquement web | dry-run Vercel : 19 fichiers non vides, web/package.json présent, aucun fichier inattendu |
| Secrets hors code | exclusions Git/Vercel ; variables Vercel Hidden/Secret confirmées |

Commandes exécutées avec succès :

```text
npm test             11/11
npm run check        6 scripts, 27 commandes, 50 clés, interactions/services validés
npm run build        dist généré
npm run test:e2e     3/3 Chromium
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

Le premier bloc `ee205eb` a été poussé sur main. Le projet Vercel est lié au dépôt
et les deux secrets de production sont présents. Les références du commit final,
du déploiement et des contrôles HTTP sont enregistrées à la fin de la livraison.
BOT_API_URL reste volontairement à renseigner après installation du VPS.
