# Bot sur Oracle Free — Ubuntu

Le panel est sur Vercel ; ces étapes installent uniquement le bot et son API sur
votre VPS. Aucune installation distante n’a été exécutée pendant le développement.
Utiliser le compte SSH de l’image, généralement `ubuntu`, et un domaine contrôlé.

Panel en ligne : https://alln-leak-panel.vercel.app/admin.html.
Référence de la distribution Node : https://github.com/nodesource/distributions.

## Installation

Node 22 est la référence. Si cette version est déjà présente, passer les étapes
NodeSource. Vérifier la distribution avec `cat /etc/os-release` avant de continuer.

```bash
sudo apt update
sudo apt install -y git curl ca-certificates
curl -fsSL https://deb.nodesource.com/setup_22.x -o /tmp/nodesource-setup.sh
sudo -E bash /tmp/nodesource-setup.sh
sudo apt install -y nodejs
node --version
git clone --branch bot --single-branch https://github.com/Alln13k/Alln-Leak.git "$HOME/alln-leak"
cd "$HOME/alln-leak"
npm --prefix bot ci
sudo npm install -g pm2
cp bot/.env.example bot/.env
chmod 600 bot/.env
nano bot/.env
```

Renseigner DISCORD_TOKEN, CLIENT_ID, GUILD_ID et LEAK_CHANNEL_ID. Recopier
BOT_API_SECRET du fichier local ignoré `bot/.env` sur le poste de développement :
il doit être identique à Vercel. Garder BOT_API_HOST=127.0.0.1 et BOT_API_PORT=3001.
BOT_DATA_DIR est facultatif ; si utilisé, il doit être inscriptible et sauvegardé.
Ne pas installer les dépendances Playwright sur le VPS.

Activer les intents membres, présences et contenu des messages dans Discord.
Inviter l’application avec `bot` et `applications.commands`. Donner les permissions
des modules utilisés : gérer rôles/salons/messages, lire et envoyer des messages et
embeds, modérer/kick/ban si activés. Le rôle du bot doit être au-dessus des cibles.

```bash
cd "$HOME/alln-leak"
npm run deploy
pm2 start bot/ecosystem.config.cjs
pm2 save
pm2 startup
```

Exécuter la commande sudo exacte affichée par PM2, puis refaire `pm2 save`.
Une seule instance fork, jamais de cluster.

```bash
pm2 status
pm2 logs alln-leak --lines 80
ss -ltn | grep 3001
```

Le port doit écouter sur 127.0.0.1:3001, pas publiquement. Les erreurs fatales
provoquent une sortie non nulle ; PM2 limite les relances et attend 12 s à l’arrêt.

## HTTPS et raccordement Vercel

Créer le DNS A `api.votre-domaine.fr` vers le VPS. N’ajouter AAAA que si IPv6 est
fonctionnel. Autoriser TCP 80/443 dans l’ingress Oracle/NSG et le pare-feu local,
conserver SSH et garder 3001 fermé publiquement. Ne pas réinitialiser le pare-feu.
Installer [Caddy selon sa procédure Ubuntu](https://caddyserver.com/docs/install#debian-ubuntu-raspbian).
Configurer `/etc/caddy/Caddyfile` :

```caddy
api.votre-domaine.fr {
    encode zstd gzip
    reverse_proxy 127.0.0.1:3001
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
curl -i https://api.votre-domaine.fr/api/state
```

La réponse attendue sans token est **401**. Ajouter ensuite BOT_API_URL sur Vercel
(voir [VERCEL.md](VERCEL.md)), puis redéployer la production. Ouvrir `/admin.html`
avec PANEL_ADMIN_KEY conservée dans `web/.env.local` sur le poste de développement.
Vérifier sur un salon et rôle de test : publication, édition, archive, suppression,
attribution/retrait de rôle, puis catalogue d’une publication explicitement publique.

## Mise à jour

```bash
cd "$HOME/alln-leak"
pm2 stop alln-leak
tar -czf "$HOME/alln-leak-data-$(date +%Y%m%d-%H%M%S).tar.gz" bot/data
git pull --ff-only origin main
npm --prefix bot ci
npm run deploy
pm2 start alln-leak
pm2 save
```

Adapter la sauvegarde à BOT_DATA_DIR si utilisé. Ne jamais écraser les données
en mettant le code à jour. Pour relire .env, redémarrer le bot. Un JSON corrompu
doit être conservé pour diagnostic puis restauré depuis une sauvegarde validée.
