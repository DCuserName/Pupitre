# Appli de cours (nom à trouver)

Appli web pour étudiants. Quand on l'ouvre, elle affiche le cours du moment et ramène au dernier fichier de cette matière, à la bonne page. On y prend ses notes au stylet, sur le PDF du cours ou une page blanche. L'écriture doit être aussi agréable que dans GoodNotes : sans ça, personne n'utilisera l'appli.

Le code doit rester simple à lire et à expliquer.

## Façon de travailler

- Réponds en français, simplement.
- Une seule étape à la fois. Propose un plan et attends l'accord avant de coder.
- Explique chaque choix technique en une ou deux phrases, avec l'alternative écartée.
- Demande avant d'ajouter une dépendance, et donne sa licence.
- À la fin de chaque étape : lance les tests, dis comment vérifier à la main, puis propose un commit avec un message clair.
- N'ajoute pas de fonction hors de la première version sans qu'on te le demande.

## Principes

- Deux gestes au maximum entre l'ouverture et le cours.
- Fonctionne sans compte, sans serveur, sans Moodle et hors ligne.
- Les données restent sur l'appareil et peuvent être exportées facilement.
- Si le calendrier disparaît ou change, les matières et les fichiers restent.
- Cible principale : Safari sur iPad, au doigt et au stylet. Doit aussi marcher sur ordinateur et Android.

## Première version

1. Accueil : cours du moment en évidence (heure, salle), puis le reste de la journée.
2. Import d'un calendrier par fichier `.ics`.
3. Saisie à la main en secours, avec semaine A, semaine B ou toutes les semaines, et un bouton pour recaler la semaine.
4. Regroupement des événements par matière : l'appli propose, l'utilisateur confirme une fois. Il peut écarter ce qui n'est pas un cours.
5. Un dossier par matière, dans un panneau à gauche que l'on déroule.
6. Import d'un PDF ou photo d'une feuille, rangés dans une matière.
7. Affichage des PDF, avec mémorisation de la dernière page.
8. Bouton « Reprendre » : rouvre le dernier fichier de la matière.
9. Lien vers la page Moodle de chaque matière, collé par l'utilisateur.
10. Prise de notes au stylet sur un PDF ou une page blanche (unie, lignée, quadrillée) :
    - trait sans retard visible, sensible à la pression si le stylet le permet ;
    - le stylet écrit, le doigt fait défiler et zoome, la paume est ignorée ;
    - stylo, surligneur, gomme, annuler et rétablir, quelques couleurs ;
    - enregistrement automatique, export du PDF annoté.
11. Export et import de toutes les données.

## Pas maintenant

Lien d'agenda (demande un relais en ligne), récupération automatique depuis Moodle, travail à plusieurs, tableau blanc, Nextcloud, fusion de PDF, reconnaissance de texte, IA.

Garde seulement un modèle de données qui permettra de les ajouter. Pour le travail à plusieurs, chaque annotation a donc un identifiant unique, un auteur, une page et une date, et reste séparée du PDF d'origine.

Le travail à plusieurs visé plus tard : partir d'un PDF ou d'un tableau blanc, partager par QR code, rejoindre sans compte avec un prénom, stylet sur tablette et texte au clavier sur ordinateur, puis exporter un seul PDF.

## Choix techniques

- TypeScript et Vite, appli web installable (PWA), hébergée sur GitHub Pages.
- Interface : TypeScript seul pour le prototype. Framework à choisir à l'étape 2 (piste : Svelte), en privilégiant ce qui est simple à comprendre.
- `vitest` (MIT) : tests.
- `ical.js` (MPL-2.0) : lecture des calendriers.
- `pdfjs-dist` (Apache-2.0) : affichage des PDF.
- `dexie` (Apache-2.0) : stockage dans le navigateur.
- `perfect-freehand` (MIT) : forme des traits.
- `pdf-lib` (MIT) : export du PDF annoté. Pas de nouvelle version depuis 2022 : cherche une alternative maintenue avant de la retenir.
- `vite-plugin-pwa` (MIT) : installation et mode hors ligne.

Le stockage du navigateur n'est pas une sauvegarde : Safari peut l'effacer. Préviens l'utilisateur et rappelle-lui d'exporter.

## Licences

- Ne copie jamais de code venant de Saber, InkStead, LeedPDF ou moodle-dl (GPL ou AGPL).
- OpenNotes et moodle-sync sont en MIT : code réutilisable, en gardant la mention de l'auteur.
- Tiens à jour une section « Construit avec » dans le README.

## Confidentialité

Le dépôt est public. N'y mets jamais de vrai calendrier, de lien d'agenda, de cours, de mot de passe, de clé ou d'information personnelle sur l'auteur. Les fichiers privés vont dans `prive/`, et les consignes personnelles dans `CLAUDE.local.md` : Git ignore les deux. Les tests utilisent uniquement des données inventées.

## Étapes

1. Prototype d'écriture : une page qui affiche un PDF et permet d'écrire dessus au stylet, mise en ligne sur GitHub Pages (Safari ne donne tous les points du stylet qu'en HTTPS) et à tester sur l'iPad. Si ce n'est pas agréable, on s'arrête pour revoir le choix de l'appli web.
2. Structure du projet et page d'accueil avec un faux emploi du temps.
3. Import `.ics` et regroupement par matière. Le fichier de test doit contenir : semaines A et B, un cours annulé, un cours déplacé, une matière écrite de trois façons, un événement personnel, un changement d'heure.
4. Matières, import de fichiers et photos, bouton « Reprendre ».
5. Prise de notes complète, à partir du prototype : outils, page blanche, enregistrement, export.
6. Saisie à la main avec semaines A et B.
7. Export et import des données, installation sur iPad.
