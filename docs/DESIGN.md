# Liquid Glass — ALLN LEAK

La couche visuelle reste séparée des formulaires et de l’API. Aucun WebGL ni
framework : aurora CSS, grain SVG statique et interactions vanilla.

| Fichier | Responsabilité |
|---|---|
| web/public/admin.html | Décor, mêmes IDs métier, modal et notifications |
| web/public/glass.css | Design tokens, verre, reflets, layout et animations |
| web/public/effects.js | Spotlight, tilt, magnétisme, ripple, navigation, modal, toasts |
| web/public/app.js | Logique existante avec hooks de présentation |
| web/public/fonts/ | Space Grotesk et Inter WOFF2 Latin, licences OFL |
| web/build.mjs / server.mjs | Distribution des assets auto-hébergés |

## Régler les effets

Modifier les variables en tête de glass.css et reconstruire :

| Variable | Défaut | Réglage |
|---|---|---|
| --mesh-opacity | .44 | Intensité des aurores |
| --mesh-duration | 24s | Vitesse de déplacement |
| --glass-blur | 24px | Flou derrière les panneaux |
| --glass-saturation | 155% | Saturation du fond |
| --glass-radius | 26px | Rayon des panneaux |
| --glass-distortion | 8 | Déplacement SVG des reflets, 0 pour couper |
| --grain-opacity | .035 | Grain |
| --spotlight-opacity | .13 | Halo du pointeur |
| --tilt-max | 3 | Amplitude totale en degrés, 0 pour couper |
| --magnetic-distance | 3 | Amplitude totale en px, 0 pour couper |

La distorsion concerne les reflets, jamais les textes ou champs. Un fond opaque
prend le relais si backdrop-filter n’est pas disponible. Tilt et magnétisme
exigent un pointeur fin ; le mobile reçoit un blur réduit et un dock flottant.

prefers-reduced-motion coupe les animations et la 3D. Le mode faible mémoire
simplifie le fond. Les animations CSS sont suspendues quand l’onglet est caché.
Le pointeur utilise un seul gestionnaire et requestAnimationFrame, sans boucle
permanente ; les déplacements utilisent transform/opacity.

Les confirmations dialog gèrent annulation clavier, contenu textContent et focus.
Les toasts sont annoncés sans déplacer le focus. La sidebar reste ancrée à la
fenêtre, sans héritage des transformations du contenu. Aucun contenu utilisateur
n’est interprété comme du HTML.

`npm run test:e2e` vérifie les fonctionnalités, le dock, tous les onglets et le
mode mouvement réduit. Les captures desktop/mobile se trouvent dans test-results/.
