# Pupitre

Appli web pour étudiants : ouvrir le cours du moment et prendre ses notes au stylet, sur le PDF du cours. Cible principale : Safari sur iPad.

**État : prototype d'écriture.** Une page affiche un PDF et permet d'écrire dessus. Les traits ne sont pas encore enregistrés.

## Essayer

Le prototype est en ligne : <https://dcusername.github.io/Pupitre/>

- Le stylet écrit, un doigt fait défiler, deux doigts déplacent la page ou zooment, la paume est ignorée.
- Sur ordinateur : la souris écrit, la molette fait défiler, Ctrl + molette zoome.
- « Réglages » permet d'ajuster le trait et affiche les mesures du dernier trait.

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
| `src/main.ts` | relie les morceaux |
| `src/contacts.ts` | décide qui écrit : stylet, doigt ou paume |
| `src/fingers.ts` | défilement et gestes au doigt |
| `src/zoom.ts`, `src/geometry.ts` | zoom et calculs de position |
| `src/ink/` | trait en cours, forme des traits, modèle de données |
| `src/pdf/` | affichage des pages |
| `src/panel.ts`, `src/stats.ts` | réglages et mesures du prototype |

## Construit avec

- [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0) : affichage des PDF
- [perfect-freehand](https://github.com/steveruizok/perfect-freehand) (MIT) : forme des traits
- [Vite](https://github.com/vitejs/vite) (MIT) : construction du site
- [TypeScript](https://github.com/microsoft/TypeScript) (Apache-2.0) : langage
- [Vitest](https://github.com/vitest-dev/vitest) (MIT) : tests

## Licence

[MIT](LICENSE)
