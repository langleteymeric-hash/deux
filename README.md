# À Deux

**À Deux** est une application web de réseau social de rencontres et de simulation de vie sociale, entièrement en français. Elle combine un fil d’actualité vivant, des profils détaillés de personnalités et de personnages, des messages privés persistants, des relations évolutives, des favoris, des abonnements et un monde social avec lieux, événements et rencontres.

> **Cadre de simulation :** les profils de personnes publiques et de personnages fictifs sont des simulations. Les publications et conversations générées ne sont pas de vraies déclarations des personnes représentées. Les interactions avec les personnes réelles restent amicales et fondées sur des informations publiques. Les relations amoureuses sont non explicites, réservées aux adultes consentants et interdites avec les personnes réelles ou les personnages dont l’âge est inconnu. Aucun contenu sexuel ou intime explicite n’est produit.

## Fonctionnalités

- Fil d’actualité avec publications, images, statuts, commentaires, réponses aux commentaires, likes et cinq types de réactions.
- Publication, modification et suppression de ses propres publications.
- Publications suggérées, populaires, tendances et publications des personnages suivis.
- Comptes utilisateurs avec inscription, connexion, déconnexion et sessions persistantes.
- Profils personnalisables avec biographie, personnalité, style de communication, histoire, centres d’intérêt, photo, couverture et galerie.
- Catalogue initial de 68 personnalités et personnages, avec import de nouveaux résultats.
- Recherche mult sources avec variantes de noms, pseudonymes, noms inversés et classement par pertinence.
- Sources : Wikipédia FR/EN, Wikidata, DuckDuckGo, AniList et Jikan/MyAnimeList ; TMDB, Brave Search et Google Custom Search avec clés API.
- Filtrage des bateaux, villes, pays, listes d’équipages et entités non humaines.
- Création manuelle complète de profil, y compris galerie, œuvre d’origine, personnalité et style de conversation.
- Profils détaillés avec publications, abonnés, abonnements, likes, favoris et historique de relation.
- Conversations privées persistantes avec mémoire du contexte et choix de dialogue.
- Intégration IA configurable avec Mistral ; mode local de secours si aucune clé ou si le service est indisponible.
- Publications, commentaires, réactions, abonnements et messages simulés entre personnages.
- Relations d’amitié, de rivalité et d’amour non explicite avec affection, confiance, attachement, jalousie et rivalité.
- Lieux, événements, participants et rencontres qui ouvrent directement une conversation.
- Favoris et abonnements sauvegardés, avec sections dédiées.
- Notifications persistantes avec statut lu/non lu.
- Interface moderne, immersive, responsive et entièrement en français.
- Sauvegarde JSON atomique côté serveur, jamais dans le `localStorage` du navigateur.
- Configuration des clés API depuis l’interface ou le fichier `.env`, sans renvoyer les secrets au navigateur.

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

## Configuration des API

Copiez le fichier d’exemple puis adaptez vos valeurs :

```bash
cp .env.example .env
```

Variables disponibles :

| Variable | Service |
|---|---|
| `BRAVE_SEARCH_API_KEY` | Brave Search |
| `GOOGLE_SEARCH_API_KEY` | Google Custom Search |
| `GOOGLE_SEARCH_CX` | Identifiant de moteur Google |
| `TMDB_API_KEY` | TMDB pour les personnes du cinéma et de la télévision |
| `MISTRAL_API_KEY` | Conversations IA |
| `MISTRAL_API_BASE_URL` | URL de l’API Mistral, par défaut `https://api.mistral.ai/v1` |
| `DATA_FILE` | Emplacement de la base locale |
| `PORT` | Port du serveur local |
| `COOKIE_SECURE` | `true` uniquement derrière HTTPS |

Vous pouvez aussi configurer ces services depuis **Paramètres**. Les clés sont stockées côté serveur et l’API renvoie seulement un indicateur de configuration, jamais leur valeur.

Wikipédia, Wikidata, DuckDuckGo, AniList et Jikan fonctionnent sans clé. Si une source est indisponible, l’application affiche un avertissement et propose la création manuelle du profil. Sans clé IA, ou si le service distant échoue, les conversations utilisent clairement le **mode local de secours**.

## Sauvegarde des données

Au premier démarrage, l’application crée :

```text
data/database.json
```

Ce fichier contient les comptes, profils, favoris, abonnements, publications, commentaires, réactions, messages, relations, événements, notifications et réglages. Il est ignoré par Git et créé avec des permissions restreintes. Pour changer de machine ou faire une sauvegarde, copiez `data/database.json`.

Pour utiliser un autre emplacement :

```bash
DATA_FILE=/chemin/vers/database.json npm start
```

Le stockage JSON atomique est adapté à un usage local et à une petite communauté multi-utilisateurs. Pour une très grande installation, l’architecture peut être adaptée à une base de données SQL externalisée.

## Tests et vérification

```bash
npm run check
npm test
```

La suite utilise le runner intégré de Node.js. Elle couvre la persistance, la migration des données, le filtrage et le classement des recherches, l’authentification, les publications et leur modification, les réponses aux commentaires, les réactions, les abonnements, les favoris, la découverte, les profils manuels, les messages avec choix, l’IA et son secours, les relations adultes, les rencontres, les événements, les notifications, les réglages et la simulation.

## Structure du projet

```text
├── .env.example
├── .gitignore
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
│   ├── ai.js
│   ├── app.js
│   ├── auth.js
│   ├── search.js
│   ├── seed.js
│   ├── simulation.js
│   ├── social.js
│   ├── store.js
│   └── utils.js
└── tests/
    ├── ai.test.js
    ├── api.test.js
    ├── search.test.js
    ├── social.test.js
    └── store.test.js
```

## Routes API principales

| Méthode | Route | Fonction |
|---|---|---|
| `POST` | `/api/auth/register` | Inscription |
| `POST` | `/api/auth/login` | Connexion |
| `POST` | `/api/auth/demo` | Session de démonstration |
| `GET` | `/api/feed` | Fil d’actualité |
| `GET` | `/api/discover` | Suggestions, populaire et tendances |
| `POST` | `/api/posts` | Créer une publication |
| `PATCH` | `/api/posts/:id` | Modifier une publication |
| `DELETE` | `/api/posts/:id` | Supprimer une publication |
| `POST` | `/api/posts/:id/comments` | Commenter ou répondre |
| `PUT` | `/api/posts/:id/reaction` | Réagir |
| `GET` | `/api/profiles/catalogue` | Catalogue |
| `GET` | `/api/search/characters?q=...` | Recherche mult sources |
| `POST` | `/api/profiles` | Créer un profil manuel |
| `POST` | `/api/profiles/import` | Importer un résultat |
| `POST` | `/api/profiles/:id/follow` | Suivre ou ne plus suivre |
| `POST` | `/api/profiles/:id/favorite` | Ajouter ou retirer un favori |
| `POST` | `/api/profiles/:id/meet` | Commencer une rencontre |
| `GET` | `/api/favorites` | Favoris |
| `GET` | `/api/subscriptions` | Abonnements |
| `GET` | `/api/conversations` | Conversations |
| `POST` | `/api/conversations/:id/messages` | Message, choix et réponse IA |
| `GET` | `/api/world` | Lieux et événements |
| `POST` | `/api/events` | Créer un événement |
| `POST` | `/api/events/:id/meet` | Rencontrer un participant |
| `GET` | `/api/notifications` | Notifications |
| `GET` | `/api/me/activity` | Historique d’activité |
| `GET/PATCH` | `/api/settings` | Réglages et clés API |
| `POST` | `/api/simulation/run` | Interaction simulée |
