# Pupitre

Appli web pour étudiants : ouvrir le cours du moment et prendre ses notes au stylet, sur le PDF du cours. Cible principale : Safari sur iPad.

**État : en construction.** L'accueil montre un emploi du temps inventé. Chaque cours ouvre un PDF de démonstration sur lequel on peut écrire. Les traits ne sont pas encore enregistrés.

## Essayer

L'appli est en ligne : <https://dcusername.github.io/Pupitre/>

- L'accueil met en évidence le cours du moment. Des boutons simulent d'autres heures de la journée.
- Le stylet écrit, un doigt fait défiler, deux doigts déplacent la page ou zooment, la paume est ignorée.
- Sur ordinateur : la souris écrit, la molette fait défiler, Ctrl + molette zoome.
- « Réglages » permet d'ajuster le trait et affiche les mesures du dernier trait et du dernier geste à deux doigts.

Il faut iPadOS 18.2 ou plus récent. Le PDF ouvert reste sur l'appareil.

## Lancer le projet

Il faut [Node.js](https://nodejs.org) 22.13 ou plus récent.

```sh
npm install
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run dev` | lance le site sur l'ordinateur |
| `npm test` | lance les tests |
| `npm run typecheck` | vérifie les types |
| `npm run build` | construit le site dans `dist/` |
| `npm run demo` | recrée le PDF de démonstration |

## Organisation du code

| Fichier | Rôle |
|---|---|
| `src/App.svelte`, `src/router.ts` | choisit l'écran d'après l'adresse |
| `src/Home.svelte` | accueil : cours du moment et reste de la journée |
| `src/Reader.svelte` | écran d'un cours : relie le PDF et les outils d'écriture |
| `src/schedule/` | emploi du temps : modèle de données, calcul de la journée, exemple inventé |
| `src/contacts.ts` | décide qui écrit : stylet, doigt ou paume |
| `src/fingers.ts` | défilement et gestes au doigt |
| `src/zoom.ts`, `src/geometry.ts` | zoom et calculs de position |
| `src/ink/` | trait en cours, forme des traits, modèle de données |
| `src/pdf/` | affichage des pages |
| `src/panel.ts`, `src/stats.ts` | réglages et mesures du prototype |

## Construit avec

- [Svelte](https://github.com/sveltejs/svelte) (MIT) : interface
- [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0) : affichage des PDF
- [perfect-freehand](https://github.com/steveruizok/perfect-freehand) (MIT) : forme des traits
- [Vite](https://github.com/vitejs/vite) (MIT) : construction du site
- [TypeScript](https://github.com/microsoft/TypeScript) (Apache-2.0) : langage
- [Vitest](https://github.com/vitest-dev/vitest) (MIT) : tests

## Licence

[MIT](LICENSE)
