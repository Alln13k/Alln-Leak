# Signal & Bruit — ALLN LEAK

Direction du panel : monochrome, grille suisse, surfaces planes et typographie
contrastée. Les routes, formulaires, IDs et contrats métier sont conservés.

## Choix typographique

- **Syne**, titres et logo : grotesque sculpturale, grande, tracking négatif.
  Elle apporte une identité éditoriale sans référence au terminal ou à Matrix.
- **Inter**, corps et champs : lecture confortable et formes neutres.
- **IBM Plex Mono**, labels, index, métadonnées et boutons uniquement : repères
  techniques précis sans transformer toute l’interface en faux terminal.

Polices auto-hébergées dans web/public/fonts/, avec licences OFL. Aucun service
de polices externe n’est appelé. Couleurs principales : #050505, #0A0A0A, #EDEDED,
gris. Le rouge est réservé à la suppression, le rouge/cyan aux glitches brefs.

## Fichiers

| Fichier | Responsabilité |
|---|---|
| web/public/glass.css | Nouvelle direction monochrome ; ancienne URL conservée |
| web/public/signal.js | Décodage, glitch rare, réticule, coordonnées et horloge réelle |
| web/public/effects.js | Helpers UI existants : modal, transitions, notifications, compteurs |
| web/public/admin.html | Structure métier conservée, chargement de la couche visuelle |
| web/public/fonts/ | Syne/Inter/IBM Plex Mono et licences |
| web/server.mjs / build.mjs | Distribution locale et Vercel des assets |

## Intensité et désactivation

Modifier les tokens dans glass.css, puis `npm run build` :

| Variable | Défaut | Effet |
|---|---|---|
| --glitch-intensity | 1 | Décalage des bandes et séparation RGB ; 0 désactive |
| --decode-enabled | 1 | 0 désactive le décodage |
| --background-mark-opacity | .055 | ALLN outline ; 0 le masque |
| --grid-opacity | .07 | Grille du fond ; 0 la masque |
| --grain-opacity | .035 | Grain ; 0 le masque |
| --tilt-max | 1.2 | Amplitude totale du tilt des cartes ; 0 le coupe |
| --spotlight-opacity | .025 | Reflet blanc des cartes |

**Aucun fond WebGL n’est utilisé.** Le fond est un ALLN outline avec parallaxe,
une grille, un grain discret et de légères lignes de fond. Pour un fond uni,
mettre background-mark-opacity, grid-opacity et grain-opacity à 0.

Glitch du titre : intervalle aléatoire 6–12 s, durée 190 ms ; survol : 120 ms.
Décodage : environ 340–650 ms suivant le contexte. Les textes réels sont conservés
dans le DOM et les calques visuels sont aria-hidden. Pas d’innerHTML utilisateur.
Les crochets de boutons sont des traits CSS pour préserver leur nom accessible.

prefers-reduced-motion coupe scramble, glitch, parallaxe et tilt. Les effets
cessent en onglet caché. Le dock mobile conserve les noms des onglets et le focus.
L’horloge est réelle (Europe/Paris) ; aucune latence, version ou durée de bot
inventée n’est affichée.

Validation : tests de familles chargées, palette, noms accessibles et parcours
CRUD existants, puis inspection des captures desktop/mobile. Les captures sont
livrées dans docs/screenshots/ et les rapports dans test-results/ (ignoré par Git).
