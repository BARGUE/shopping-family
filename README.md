# Générateur de courses alimentaires

App React Native / Expo qui génère automatiquement un planning de repas et la liste
de courses correspondante, à partir de recettes Spoonacular traduites en français via DeepL.

## Installation

```bash
npm install
npx expo start
```

Scanne le QR code avec l'app Expo Go (Android/iOS) ou lance un simulateur.

## Clés API à obtenir (gratuites)

1. **Spoonacular** : https://spoonacular.com/food-api/console#Dashboard
   → Plan gratuit avec un quota de points par jour (largement suffisant pour un usage perso).
2. **DeepL** : https://www.deepl.com/pro-api
   → Choisis "API Free", 500 000 caractères/mois gratuits. Ta clé se termine par `:fx`.

### Les clés ne vivent PAS dans l'app

Pour éviter que les clés se retrouvent en clair dans le bundle (elles seraient
extractibles par n'importe qui), l'app passe par un **proxy Cloudflare Worker**
qui détient les clés côté serveur. Voir [worker/README.md](worker/README.md) pour
le mettre en place (dev local en 2 min, déploiement gratuit).

Côté app, une seule variable dans `.env` (copie depuis `.env.example`) :

```
EXPO_PUBLIC_API_PROXY_URL=http://localhost:8787   # ou l'URL déployée
```

## Comment ça marche

1. **Onglet Planning** : choisis une durée (1 jour / 3 jours / semaine) et un nombre
   de repas par jour (minimum 2), puis "Générer le planning". L'app va chercher des
   recettes aléatoires sur Spoonacular, les traduit en français, et construit le planning.
2. **Onglet Courses** : liste consolidée de tous les ingrédients du planning, avec
   quantités additionnées et cases à cocher.
3. Tout est mis en cache en local (SQLite) : une recette déjà traduite n'est jamais
   re-traduite, ce qui économise ton quota DeepL.

## Point d'attention : conditions d'utilisation Spoonacular

Les CGU de Spoonacular demandent de ne mettre les données en cache que 1h maximum
avant de les rafraîchir via l'API. Ce projet met les recettes traduites en cache de
façon persistante en local (SQLite) pour limiter les appels DeepL/Spoonacular côté
usage personnel. C'est un choix pragmatique pour une app perso à faible volume, mais
ce n'est techniquement pas conforme à leurs CGU au sens strict. Si tu veux rester
strictement conforme, il faudrait ajouter une purge automatique du cache après 1h
(happy to add this if you want).

## Prochaines améliorations possibles

- Choisir soi-même les recettes plutôt que génération aléatoire (recherche + favoris)
- Filtres (végétarien, sans gluten, budget, temps de préparation)
- Édition manuelle de la liste de courses (ajouter un article)
- Export / partage de la liste de courses
- Regroupement des ingrédients par rayon de supermarché
