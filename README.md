# À Deux

**À Deux** est une application web de réseau social de rencontres et de simulation de vie sociale, entièrement en français. Elle combine un fil d’actualité, des profils de personnalités et de personnages, des messages privés persistants, des relations évolutives et un monde social avec lieux et événements.

> Les profils de personnes publiques et de personnages fictifs sont des **simulations**. Les publications et conversations générées ne sont pas de vraies déclarations des personnes représentées. Les informations biographiques réelles sont limitées à des données publiques et neutres.

## Fonctionnalités

- Fil d’actualité avec publications, images, commentaires, likes et cinq types de réactions.
- Comptes utilisateurs avec inscription, connexion, déconnexion et sessions persistantes.
- Profils personnalisables avec biographie, centres d’intérêt, photo, couverture, abonnés et abonnements.
- Catalogue initial de plus de 60 personnalités et personnages, avec import de nouveaux résultats.
- Recherche mult sources avec variantes de noms : Wikipédia FR/EN, Wikidata, DuckDuckGo, Brave Search et Google Custom Search.
- Filtrage des résultats pour exclure les bateaux, villes, pays, listes d’équipages et entités non humaines.
- Création manuelle de profil lorsque la recherche ne trouve rien.
- Profils détaillés avec photos, biographies, publications, abonnements et historique de relation.
- Conversations privées persistantes avec mémoire des derniers sujets et réponses contextuelles.
- Publications, commentaires, réactions, abonnements et messages simulés entre personnages.
- Relations d’amitié, d’affection et de rivalité avec scores et historique.
- Lieux, événements, participants et rencontres dans le monde social.
- Notifications persistantes avec statut lu/non lu.
- Interface moderne, immersive, responsive et entièrement en français.
- Sauvegarde JSON atomique sur le serveur.
- Configuration des clés API depuis l’interface, sans renvoyer les secrets au navigateur.

## Prérequis

- Node.js **18.17 ou supérieur**
- npm

## Installation et lancement

```bash
npm install
npm start
```

Ouvrez ensuite [http://127.0.0.1:3000](http://127.0.0.1:3000).

Le serveur écoute uniquement sur `127.0.0.1`, en local. Pour utiliser un autre port :

```bash
PORT=3001 npm start
```

### Compte de démonstration

- Nom d’utilisateur : `demo`
- Mot de passe : `demo1234`

Vous pouvez aussi cliquer sur **« Explorer avec le compte démo »** ou créer votre propre compte.

## Tests et vérification

```bash
npm run check
npm test
```

La suite de tests utilise le runner intégré de Node.js. Elle couvre la persistance, le filtrage des recherches, l’authentification, les publications, les commentaires, les réactions, les abonnements, les profils manuels, les messages, les événements, les notifications, les réglages et la simulation.

## Sauvegarde des données

Au premier démarrage, l’application crée :

```text
data/database.json
```

Ce fichier contient les comptes, publications, messages, relations, notifications et réglages. Il est ignoré par Git. Pour changer de machine ou faire une sauvegarde, copiez le fichier `data/database.json`.

Pour utiliser un autre emplacement :

```bash
DATA_FILE=/chemin/vers/database.json npm start
```

## Clés API de recherche

Ouvrez **Réglages** dans l’interface pour configurer :

- Brave Search
- Google Custom Search
- Google CX

Les clés sont stockées côté serveur dans `data/database.json`. L’API renvoie seulement un indicateur indiquant qu’une clé est configurée, jamais sa valeur.

Vous pouvez également définir ces variables d’environnement avant le démarrage :

```bash
BRAVE_SEARCH_API_KEY=votre_cle
GOOGLE_SEARCH_API_KEY=votre_cle
GOOGLE_SEARCH_CX=votre_identifiant
```

Wikipédia, Wikidata et DuckDuckGo fonctionnent sans clé. Si une source est indisponible, l’application affiche un avertissement et propose la création manuelle du profil.

## Structure du projet

```text
├── package.json
├── package-lock.json
├── server.js
├── README.md
├── data/
│   └── README.md
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── app.js
│   ├── auth.js
│   ├── search.js
│   ├── seed.js
│   ├── simulation.js
│   ├── social.js
│   ├── store.js
│   └── utils.js
└── tests/
    ├── api.test.js
    ├── search.test.js
    └── store.test.js
```

## Routes API principales

| Méthode | Route | Fonction |
|---|---|---|
| `POST` | `/api/auth/register` | Inscription |
| `POST` | `/api/auth/login` | Connexion |
| `POST` | `/api/auth/demo` | Session de démonstration |
| `GET` | `/api/feed` | Fil d’actualité |
| `POST` | `/api/posts` | Créer une publication |
| `POST` | `/api/posts/:id/comments` | Commenter |
| `PUT` | `/api/posts/:id/reaction` | Réagir |
| `GET` | `/api/profiles/catalogue` | Catalogue |
| `GET` | `/api/search/characters?q=...` | Recherche mult sources |
| `POST` | `/api/profiles` | Créer un profil manuel |
| `POST` | `/api/profiles/import` | Importer un résultat |
| `POST` | `/api/profiles/:id/follow` | Suivre ou ne plus suivre |
| `GET` | `/api/conversations` | Conversations |
| `POST` | `/api/conversations/:id/messages` | Message et réponse contextuelle |
| `GET` | `/api/world` | Lieux et événements |
| `POST` | `/api/events` | Créer un événement |
| `GET` | `/api/notifications` | Notifications |
| `GET/PATCH` | `/api/settings` | Réglages et clés API |
| `POST` | `/api/simulation/run` | Interaction simulée |

## Notes techniques

- Le stockage JSON est adapté à un usage local et à une petite communauté. Pour une très grande installation multi-utilisateurs, une base de données externalisée serait nécessaire.
- Les réponses des personnages utilisent un moteur local de contexte et de relations ; aucune API d’intelligence artificielle n’est obligatoire.
- Les images peuvent être fournies par URL ou téléversées depuis le navigateur, avec une limite de 4 Mo par image.
- Les publications simulées sont identifiées dans l’interface pour éviter toute confusion avec de vraies déclarations.
