# Bot sur Wispbyte

Serveur existant « Alln UTILS », identifiant 4fed8be9, plan gratuit. Cette procédure
concerne la branche bot : code, package.json, index.js et .env sont à la racine.
Le site reste sur Vercel, branche web. Aucun secret ne doit être ajouté à Git.

## Déploiement GitHub et lancement

La liaison est déjà configurée : Alln13k/Alln-Leak, branche bot, dossier /,
déploiement à chaque push. Étapes constatées : npm ci, npm run build, puis restart.
npm run build vérifie la syntaxe des sources ESM sans connexion Discord ni secret.
Les fichiers ne doivent pas être édités manuellement sur le serveur : le prochain
déploiement les remplacerait. Conserver les fichiers hors dépôt (.env, data/).

Utiliser l’image Node.js 22 et le point d’entrée index.js (ou npm start).
Le serveur Wispbyte gère le processus ; ne pas lancer PM2 ni une deuxième instance.
Le fichier index.js racine charge src/index.js, qui lit le .env racine.

Console : https://wispbyte.com/client/servers/4fed8be9/console
GitHub : https://wispbyte.com/client/servers/4fed8be9/github

Sur le plan gratuit, le MCP ne peut pas démarrer ou redémarrer le serveur.
Le propriétaire doit appuyer sur Start dans la console. Quand le serveur est
éteint, le déploiement Git reste waiting et ses étapes se déroulent au démarrage.
Après Start, consulter les logs : installation, build, puis connexion Discord.
Ne pas répéter les démarrages si le nœud partagé est limité par Discord.

## Environnement

Configurer les variables via les setters .env du MCP, sans afficher leurs valeurs :
DISCORD_TOKEN, CLIENT_ID, GUILD_ID, BOT_API_SECRET, NODE_ENV=production,
BOT_API_HOST=127.0.0.1, BOT_API_PORT=3001. LEAK_CHANNEL_ID est configuré pour le
salon 📦・leak (1574921780727128214). BOT_DATA_DIR peut rester absent : data/ est local.
Ne pas copier un chemin Windows ou Oracle dans le conteneur Linux.

Les intents membres, présences et contenu des messages doivent être activés dans
Discord Developer Portal. Le rôle du bot doit dépasser les rôles qu’il gère.
Enregistrer les slash commands avec npm run deploy depuis un environnement
contenant le même .env ; une seule inscription par changement de définitions.

## Panel web et limites

Le port alloué constaté est 11635. L’API reste en écoute locale pour cette phase.
Avant raccordement Vercel, créer et vérifier un sous-domaine HTTPS Wispbyte,
configurer l’écoute sur 0.0.0.0 et le port alloué, puis définir BOT_API_URL sur
Vercel. Ne pas transmettre BOT_API_SECRET à une origine HTTP non protégée.
BOT_API_SECRET doit rester identique sur le bot et sur Vercel.

Les changements de .env prennent effet au prochain démarrage. Les sauvegardes
automatiques ne sont pas disponibles sur ce plan ; télécharger data/ avant toute
intervention destructive. Le pass MCP gratuit a une durée limitée ; le renouveler
si nécessaire dans les connexions IA Wispbyte. Se connecter régulièrement au
compte Wispbyte pour respecter les conditions d’activité du plan gratuit.

## Journal du 12 décembre 2026

Inspection du serveur, de la liaison GitHub et de la file d’attente. Ajout du build
manquant et de cette passation. Serveur initialement vide et offline ; aucun bot
connecté ne doit être annoncé avant confirmation par la console. Les réglages de
startup ne sont pas exposés par les permissions MCP actuelles (console, fichiers).
Le token a été vérifié auprès de Discord : identité Alln UTILS et CLIENT_ID
cohérents. Les 27 commandes ont été enregistrées sur le serveur configuré.
Les 8 variables distantes sont configurées ; les valeurs sensibles restent
masquées. Code bot publié : 3246698, build local validant 81 fichiers.
Le déploiement est initialement retenu jusqu’à 14 h 13 min 48 s (Paris) par la
limite horaire Wispbyte ; attendre sa récupération avant le premier démarrage.
La CI du commit 3246698 est verte (run 48978075581). Discord confirme que les
intents membres, présences et contenu des messages sont déjà autorisés.
À 14 h 14 (Paris), le pull GitHub est terminé : fichiers à la racine confirmés par
le MCP, .env et ses 8 variables conservés. Le serveur reste offline, le déploiement
waiting ; npm ci et npm run build attendent le premier Start manuel. live_commit
est nul : la connexion du processus Wispbyte à Discord n’est pas encore vérifiée.
