# Signal & Bruit — ALLN LEAK

## Direction actuelle : liquid glass arrondi et gras

À la demande suivante, `web/public/rounded.css` est chargé après les styles
existants. Il conserve les IDs et contrats, tout en réintroduisant le verre,
les arrondis et les effets 3D. Le reste de ce document décrit la passe monochrome
précédente et sert d’historique.

- Manrope variable auto-hébergée : titres 750–800, corps 500–600, boutons gras.
  Les métadonnées conservent IBM Plex Mono. Licence dans public/fonts/.
- Panneaux 24–30 px, champs 15 px, boutons 13 px et tags en pills.
- Surfaces translucides, backdrop-filter, reflet blanc et ombres superposées.
- Tilt piloté par le pointeur sur cartes/aperçu ; le formulaire s’immobilise en
  focus. Flottement doux de l’aperçu, fond en volumes gris animés, sans WebGL.
- Curseur normal, décodage et glitch désactivés pour une ambiance plus fluide.
- Mobile : blur réduit, dock arrondi ; prefers-reduced-motion coupe mouvement/3D.

Tokens à régler dans rounded.css : `--panel-radius`, `--field-radius`,
`--glass-blur`, `--glass-opacity`, `--tilt-max`, `--float-distance`,
`--spotlight-opacity`. Mettre tilt-max et float-distance à 0 pour supprimer les
déplacements. Le fond opaque prend le relais sans support du backdrop-filter.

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
