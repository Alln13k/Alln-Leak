# Site et panel sur Vercel

Projet `alln-leak-panel`, équipe `mrfayzlis-projects`, dépôt connecté
https://github.com/Alln13k/Alln-Leak, branche production `web` après séparation.

| Réglage | Valeur |
|---|---|
| Root Directory | web |
| Framework | Other |
| Build Command | npm run build |
| Output Directory | dist |
| Node | 22.x |
| Sources hors racine | exclues |

Les fonctions `web/api/` et `web/lib/` restent côté serveur. Le bot, ses données
et son daemon ne sont pas hébergés sur Vercel.

`git.deploymentEnabled` n’autorise que la branche `web`. La branche bot possède
un `web/vercel.json` minimal désactivant les déploiements, sans code de site.
Référence : https://vercel.com/docs/project-configuration/git-configuration.

BOT_API_SECRET et PANEL_ADMIN_KEY sont déjà configurés comme secrets de production
après autorisation explicite. BOT_API_URL doit être ajouté quand le bot Oracle et
son HTTPS sont installés. Aucun secret n’a de préfixe public.

```sh
npx --yes vercel login
npx --yes vercel project inspect alln-leak-panel --scope mrfayzlis-projects --non-interactive
npx --yes vercel link --project alln-leak-panel --scope mrfayzlis-projects --yes --cwd web
npx --yes vercel env add BOT_API_URL --environment production --project alln-leak-panel --scope mrfayzlis-projects --cwd web
```

Saisir l’URL `https://api.votre-domaine.fr` dans l’invite. Pour une nouvelle
installation ou une rotation, les secrets passent aussi par stdin/l’invite :

```sh
npx --yes vercel env add BOT_API_SECRET --environment production --sensitive --project alln-leak-panel --scope mrfayzlis-projects --cwd web
npx --yes vercel env add PANEL_ADMIN_KEY --environment production --sensitive --project alln-leak-panel --scope mrfayzlis-projects --cwd web
```

Ne pas remplacer les valeurs existantes sans rotation coordonnée avec le VPS.
Ne pas utiliser --value pour mettre un secret dans l’historique de commandes.
Les variables de preview sont distinctes et ne sont pas provisionnées ici.

Le push sur web déclenche le build Git avec la racine `web`. Pour observer :

```sh
npx --yes vercel list alln-leak-panel --scope mrfayzlis-projects
npx --yes vercel inspect URL_DU_DEPLOIEMENT --scope mrfayzlis-projects
```

Pour un envoi CLI, lancer depuis la **racine du monorepo** (pas depuis web/, sinon
le CLI ajoute le Root Directory et cherche web/web). Le .vercelignore racine exclut
le bot, les données, les tests et tous les .env. Vérifier les fichiers puis déployer :

```sh
npx --yes vercel deploy --dry --json --project alln-leak-panel --scope mrfayzlis-projects
npx --yes vercel deploy --prod --project alln-leak-panel --scope mrfayzlis-projects
```

Ne jamais inclure les .env. Une fois les variables changées,
redéployer pour les prendre en compte. Vérifier `/`, `/admin.html`, CSS/JS/polices
et les réponses maîtrisées des fonctions sans VPS ; aucune donnée de démonstration
ne doit masquer un raccordement manquant.

Références : [configuration](https://vercel.com/docs/project-configuration),
[connexion Git](https://vercel.com/docs/cli/git).
