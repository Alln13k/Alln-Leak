# Installation du lot A

## Lot B

Dans Discord Developer Portal, Applications → ton application → Bot → Privileged Gateway Intents, activer Server Members Intent et Presence Intent, conserver Message Content Intent puis enregistrer. L’indicateur du panel vérifie les intents demandés par le client. Seul le portail confirme leur autorisation. Aucune nouvelle variable. Vérifier GUILD_ID et le scope applications.commands. Le démarrage crée les commandes manquantes.

Placer le rôle du bot au-dessus des cibles. Accorder Gérer les rôles, Voir le salon, Envoyer des messages, Intégrer des liens, Lire l’historique, Ajouter des réactions et, uniquement pour l’expulsion, Expulser des membres. Prévoir un salon privé de revue. Les rôles sensibles sont refusés. Les commandes staff demandent Gérer le serveur par défaut. Ajuster aussi les permissions des intégrations Discord si un rôle délégué doit les voir.

Dans Rôles automatiques, tester sur des rôles et salons dédiés. Enregistrer avant l’envoi. Vérification remplace l’ancien bouton pendant son activation. Les autres règles historiques sont indépendantes. Éviter les cibles communes. L’ancienneté s’applique aux membres déjà présents. Le mode simulation concerne les règles automatiques et non les attributions manuelles ou les expirations. Statuts conserve uniquement les états et horaires sur option, de 1 à 90 jours. Les durées sont estimées, notamment en cas de coupure. /statut reste disponible pour la confidentialité. L’attribution par invitation nécessite le suivi du lot A et une nouvelle arrivée identifiée.

Utiliser Node 22 et npm ci dans le dossier du bot. Conserver le .env et les données du serveur. Aucun nouveau secret. Vérifier GUILD_ID, CLIENT_ID, DISCORD_TOKEN, BOT_API_SECRET et le salon de publication historique.

Dans Discord Developer Portal, activer Server Members Intent pour les arrivées, départs, boosts et invitations. Conserver Presence et Message Content pour les modules existants. Autoriser applications.commands, Voir le salon, Envoyer des messages, Intégrer des liens, Joindre des fichiers, Lire l’historique, Épingler des messages et Gérer les messages. Gérer le serveur est nécessaire pour lire les invitations. Gérer les rôles est nécessaire pour une récompense, placée sous le bot et sans permissions globales.

Après sauvegarde, installer le code du bot, exécuter npm run deploy sur le serveur de test puis npm start. Déployer le panel associé. Dans Configuration choisir les salons, le rôle et les accès, enregistrer puis tester. Les modèles avancés remplacent la bienvenue classique tant qu’ils sont actifs. Variables disponibles : {mention}, {user}, {username}, {guild}, {server}, {count}, {date}, {role}, {channel}. Ce dernier indique le salon système.

Le serveur Discord reste unique par instance. Utiliser un répertoire BOT_DATA_DIR distinct pour chaque instance. Ne jamais lancer deux processus sur les mêmes JSON. Sauvegarder le répertoire entier avant migration. Les exports du panel portent sur les fiches du catalogue, pas les données des membres. L’import JSON recrée des brouillons sans réutiliser les anciens messages.

