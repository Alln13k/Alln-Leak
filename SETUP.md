# Installation du lot A

Utiliser Node 22 et npm ci dans le dossier du bot. Conserver le .env et les données du serveur. Aucun nouveau secret. Vérifier GUILD_ID, CLIENT_ID, DISCORD_TOKEN, BOT_API_SECRET et le salon de publication historique.

Dans Discord Developer Portal, activer Server Members Intent pour les arrivées, départs, boosts et invitations. Conserver Presence et Message Content pour les modules existants. Autoriser applications.commands, Voir le salon, Envoyer des messages, Intégrer des liens, Joindre des fichiers, Lire l’historique, Épingler des messages et Gérer les messages. Gérer le serveur est nécessaire pour lire les invitations. Gérer les rôles est nécessaire pour une récompense, placée sous le bot et sans permissions globales.

Après sauvegarde, installer le code du bot, exécuter npm run deploy sur le serveur de test puis npm start. Déployer le panel associé. Dans Configuration choisir les salons, le rôle et les accès, enregistrer puis tester. Les modèles avancés remplacent la bienvenue classique tant qu’ils sont actifs. Variables disponibles : {mention}, {user}, {username}, {guild}, {server}, {count}, {date}, {role}, {channel}. Ce dernier indique le salon système.

Le serveur Discord reste unique par instance. Utiliser un répertoire BOT_DATA_DIR distinct pour chaque instance. Ne jamais lancer deux processus sur les mêmes JSON. Sauvegarder le répertoire entier avant migration. Les exports du panel portent sur les fiches du catalogue, pas les données des membres. L’import JSON recrée des brouillons sans réutiliser les anciens messages.

