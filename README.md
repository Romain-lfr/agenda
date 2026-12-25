# Agenda

Un agenda personnel à partager par lien, pensé pour les étudiants dont l'emploi du temps est sur ADE. Vos proches voient quand vous êtes libre, sans créer de compte et sans pouvoir modifier quoi que ce soit.

L'agenda affiche :

- vos cours, importés automatiquement depuis ADE, avec la pause de midi et les pauses entre deux cours
- vos soirées et moments perso, ponctuels ou répétés
- vos moments bloqués, affichés « Occupé » sans plus de détail
- l'endroit où vous dormez le week-end

Il comporte deux parties :

- `/a/VOTRE-CODE` : la vue partagée, en lecture seule
- `/admin` : votre espace de gestion, protégé par mot de passe

L'application a été conçue pour l'ADE de l'Université de Rennes. La lecture des groupes suit le format des intitulés de cours de cette université (par exemple `TD 3D I`) : ailleurs, il faudra sans doute adapter `lib/ade.ts`.

## Prérequis

- Node.js 20.9 ou plus récent, pour l'essayer en local
- un compte GitHub, [Neon](https://neon.com) (base de données) et [Vercel](https://vercel.com) (hébergement), pour le mettre en ligne

## 1. Récupérer et personnaliser le code

Créez votre propre copie du dépôt sur GitHub (bouton **Fork**), puis clonez-la :

```bash
git clone https://github.com/VOTRE-COMPTE/agenda.git
cd agenda
npm install
```

Dans `lib/config.ts`, modifiez au minimum :

- `PRENOM` : le prénom affiché en haut de l'agenda
- `GROUPE` : votre groupe, sous la forme année, lettre, numéro (par exemple `3D2`). Les cours des autres groupes sont masqués.

Les lieux du week-end se règlent à deux endroits : `LIEUX` dans `lib/config.ts`, et les titres montrés aux visiteurs (« Chez lui », « Chez Maman »…) dans la fonction `nuitPublique` de `lib/agenda.ts`. Gardez quatre lieux dans le même ordre : le premier est votre domicile, le dernier ouvre un champ libre.

## 2. Récupérer le lien iCal d'ADE

1. Ouvrez https://planning.univ-rennes.fr, puis **Agenda**.
2. En haut, retirez avec la croix les groupes qui ne sont pas le vôtre.
3. Cliquez sur l'icône de partage, puis **Agenda** (ni « PDF », ni « Generate URL »), et copiez le lien.
4. Vérifiez le lien : le contenu téléchargé doit commencer par `BEGIN:VCALENDAR`. Si une page web s'ouvre, ce n'est pas le bon lien.

Si ADE demande des dates, choisissez jusqu'à la fin de l'année. Ne partagez pas ce lien : il donne accès à votre planning.

## 3. Essayer en local

Créez un fichier `.env.local` à la racine du projet :

```bash
ADMIN_PASSWORD="un-mot-de-passe-long"
VIEW_CODE="un-code-difficile-a-deviner"
ADE_ICS_URL="le-lien-ical-ade"
```

Gardez les guillemets autour du lien ADE.

Puis lancez :

```bash
npm run dev   # http://localhost:3000/admin
npm test      # lance les tests
```

Sans `DATABASE_URL`, une base locale est créée dans le dossier `.data`.

## 4. Mettre en ligne

1. Envoyez vos modifications de `lib/config.ts` sur GitHub (`git commit`, puis `git push`).
2. Sur Neon, créez un projet gratuit, de préférence dans une région européenne. Cliquez sur **Connect** et copiez l'adresse qui commence par `postgresql://`. Les tables se créent toutes seules à la première visite.
3. Sur Vercel, connectez-vous avec GitHub et importez votre dépôt.
4. Avant de déployer, ajoutez les variables d'environnement ci-dessous.
5. Cliquez sur **Deploy**.
6. Ouvrez `/admin` sur votre site, connectez-vous, puis cliquez sur **Copier le lien à partager**.

### Variables d'environnement

| Nom | Valeur |
| --- | --- |
| `ADMIN_PASSWORD` | mot de passe de l'espace admin, 10 caractères minimum, unique à ce site |
| `VIEW_CODE` | code du lien partagé, 10 caractères minimum, difficile à deviner |
| `ADE_ICS_URL` | lien iCal de l'étape 2 |
| `DATABASE_URL` | adresse de la base Neon (facultative en local) |
| `NEXT_PUBLIC_DEBUG_AGENDA` | facultative : `1` allume les logs de débogage, `0` les éteint |

Sur Vercel, redéployez après chaque changement de variable pour qu'il soit pris en compte.

## Ajouter un moment

Dans `/admin`, touchez un créneau de votre semaine (à la souris, vous pouvez aussi le tracer). Il se règle en tirant ses poignées ou avec les boutons − et +, puis un panneau permet de choisir le type, le titre, le lieu et la répétition. Touchez un moment existant pour le modifier, le supprimer ou sauter une seule date d'une série. La grille va de 7h à 22h : « Voir avant 7h » et « Voir après 22h », au-dessus et en dessous, affichent le reste de la journée.

Sur téléphone, glissez la grille vers la gauche ou la droite pour changer de semaine. Les visiteurs peuvent faire de même.

## Bon à savoir

- **Mise à jour des cours** : ADE est relu au maximum une fois par heure, quand quelqu'un ouvre l'agenda. Le bouton **Actualiser** force la mise à jour. Si ADE est en panne, les derniers cours importés restent affichés.
- **Couper l'accès aux visiteurs** : changez `VIEW_CODE`. L'ancien lien ne fonctionne plus.
- **Déconnecter tous vos appareils** : changez `ADMIN_PASSWORD`.
- **Vie privée** : la note d'un moment bloqué, un lieu masqué et le nom des enseignants ne sont jamais envoyés aux visiteurs.

## Déboguer

Avec `npm run dev`, des logs `[agenda:...]` s'affichent dans le terminal (accès, ADE, base, actions, pages) et dans la console du navigateur (clics, envois). En ligne, ils sont éteints par défaut.

Pour les allumer en ligne, ajoutez `NEXT_PUBLIC_DEBUG_AGENDA=1` et redéployez. Ils seront aussi visibles dans la console des visiteurs : retirez la variable une fois le problème trouvé.

Ces logs ne contiennent ni mot de passe, ni code de partage, ni lien ADE, ni note privée. En local, Next.js affiche en revanche les adresses visitées, donc le code de partage : vérifiez le terminal avant d'en publier une capture.

## Structure du projet

- `lib/config.ts` : prénom, groupe, couleurs, lieux, noms courts des matières
- `lib/ade.ts` : lecture d'ADE, midi et pauses
- `lib/moments.ts` : répétitions et informations visibles par les visiteurs
- `lib/debug.ts` : logs de débogage
- `app/a/[code]/page.tsx` : écrans des visiteurs
- `app/admin` et `components` : espace admin
