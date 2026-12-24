# Agenda de Romain

Un agenda à partager par lien : cours ADE, midi et pauses, soirées, moments bloqués, et où je dors le week-end.

- `/a/TON-CODE` : ce que voient les autres, sans compte et sans pouvoir modifier
- `/admin` : ton côté, avec mot de passe

## 1. Récupérer le lien iCal d'ADE

1. Va sur https://planning.univ-rennes.fr et ouvre **Agenda**.
2. En haut, retire 3C1, 3C2 et 3C avec la croix. Garde seulement **3D2**.
3. Clique sur l'icône de partage, puis **Agenda** (ICAL), et copie le lien.

Si ADE te demande des dates, prends jusqu'à la fin de l'année. Garde ce lien pour toi : il donne accès à ton planning.

## 2. Mettre le code sur GitHub

Crée un dépôt **privé** et vide sur GitHub, puis dans ce dossier :

```bash
git init
git add .
git commit -m "Première version"
git branch -M main
git remote add origin https://github.com/TON-COMPTE/agenda-romain.git
git push -u origin main
```

## 3. Créer la base sur Neon

1. Crée un projet gratuit sur https://neon.com, en choisissant une région en Europe.
2. Clique sur **Connect** et copie l'adresse qui commence par `postgresql://`.

Les tables se créent toutes seules à la première visite.

## 4. Mettre en ligne sur Vercel

1. Sur https://vercel.com, connecte-toi avec GitHub et importe le dépôt.
2. Avant de déployer, ajoute ces 4 variables d'environnement :

| Nom | Valeur |
| --- | --- |
| `ADMIN_PASSWORD` | ton mot de passe admin, 10 caractères minimum, unique à ce site |
| `VIEW_CODE` | le code du lien partagé, 10 caractères minimum, difficile à deviner |
| `ADE_ICS_URL` | le lien de l'étape 1 |
| `DATABASE_URL` | l'adresse de l'étape 3 |

3. Clique sur **Deploy**.
4. Ouvre `/admin` sur ton site, connecte-toi, puis **Copier le lien à partager**.

Après avoir changé une variable, il faut redéployer pour qu'elle soit prise en compte.

## Essayer sur ton ordi

```bash
npm install
cp .env.example .env.local   # puis remplis ADMIN_PASSWORD et VIEW_CODE
npm run dev                  # http://localhost:3000/admin
npm test
```

Sans `DATABASE_URL`, une base de test est créée dans `.data`.

## Bon à savoir

- **ADE** est relu au maximum une fois par heure, quand quelqu'un ouvre l'agenda. Le bouton Actualiser force la mise à jour. Si ADE est en panne, les derniers cours restent affichés.
- **Couper l'accès à tout le monde** : change `VIEW_CODE`. L'ancien lien ne marche plus.
- **Te déconnecter partout** : change `ADMIN_PASSWORD`.
- **Vie privée** : la note d'un moment bloqué, un lieu masqué et le nom des profs ne sont jamais envoyés aux visiteurs.

## Où changer quoi

- `lib/config.ts` : couleurs, groupe, prénom, noms courts des matières
- `lib/ade.ts` : lecture d'ADE, midi et pauses
- `lib/moments.ts` : répétitions et ce qui est public
- `app/a/[code]/page.tsx` : écrans des visiteurs
- `app/admin` et `components` : ton côté
