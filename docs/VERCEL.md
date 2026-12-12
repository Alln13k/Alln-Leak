# Site et panel sur Vercel — branche web à la racine

Projet `alln-leak-panel`, équipe `mrfayzlis-projects`, dépôt connecté
https://github.com/Alln13k/Alln-Leak, branche production `web`.
Ce guide concerne la branche web, où le site se trouve directement à la racine.
La sauvegarde main conserve son ancienne arborescence monorepo.

| Réglage | Valeur |
|---|---|
| Root Directory | vide : racine du dépôt |
| Framework | Other |
| Build Command | npm run build |
| Output Directory | dist |
| Node | 22.x |

Les dossiers public/, api/, lib/ et les fichiers package.json, build.mjs,
server.mjs, vercel.json sont à la racine de web. Les fonctions api/ et lib/
restent côté serveur. Aucun bot permanent ne tourne sur Vercel.

BOT_API_SECRET et PANEL_ADMIN_KEY sont déjà configurés en production. Ne pas les
remplacer sans rotation coordonnée avec le VPS. BOT_API_URL sera ajouté une fois
l’API Oracle accessible en HTTPS. Les variables de preview sont distinctes.

Depuis un clone de la branche web :

```sh
npx --yes vercel project inspect alln-leak-panel --scope mrfayzlis-projects --non-interactive
npx --yes vercel link --project alln-leak-panel --scope mrfayzlis-projects --yes
npx --yes vercel env add BOT_API_URL --environment production --project alln-leak-panel --scope mrfayzlis-projects
```

Saisir l’URL HTTPS du VPS dans l’invite. Pour une nouvelle installation ou une
rotation autorisée, saisir les secrets dans l’invite, sans --value :

```sh
npx --yes vercel env add BOT_API_SECRET --environment production --sensitive --project alln-leak-panel --scope mrfayzlis-projects
npx --yes vercel env add PANEL_ADMIN_KEY --environment production --sensitive --project alln-leak-panel --scope mrfayzlis-projects
```

Un push sur web déclenche la production. git.deploymentEnabled autorise uniquement
web ; le vercel.json racine de bot désactive ses déploiements. Le .vercelignore de
web exclut les secrets, données locales, tests, docs et sorties de build, et conserve
package.json, public/, api/, lib/ et build.mjs.

```sh
npm test
npm run build
npx --yes vercel list alln-leak-panel --scope mrfayzlis-projects
npx --yes vercel inspect URL_DU_DEPLOIEMENT --scope mrfayzlis-projects
```

Pour un envoi CLI depuis la racine du clone web uniquement :

```sh
npx --yes vercel deploy --dry --json --project alln-leak-panel --scope mrfayzlis-projects
npx --yes vercel deploy --prod --project alln-leak-panel --scope mrfayzlis-projects
```

Ne pas déployer depuis la sauvegarde main. Ne jamais inclure les .env.
Après changement de variables, redéployer. Sans BOT_API_URL, les API répondent
503 explicitement. Vérifier /, /admin.html, assets et fonctions après déploiement.

Référence : https://vercel.com/docs/project-configuration/git-configuration.

Journal — 12 décembre 2026 : Root Directory passé de web à la racine du dépôt,
commandes et chemins adaptés à la branche web aplatie ; secrets existants conservés.
