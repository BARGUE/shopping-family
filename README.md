<div align="center">

# 🧺 Liste de Courses

### Ton planning de repas et ta liste de courses, générés en un tap.

Une app mobile qui pioche des recettes réelles, les traduit en français,
met les quantités à l'échelle de ton foyer — et en sort la liste de courses.

<p>
  <img alt="React Native" src="https://img.shields.io/badge/React_Native-0.81-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
  <img alt="Expo" src="https://img.shields.io/badge/Expo_SDK-54-000020?style=for-the-badge&logo=expo&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.3_strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare_Workers-proxy-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" />
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-cache_local-003B57?style=for-the-badge&logo=sqlite&logoColor=white" />
</p>

<p>
  <a href="#-démarrage-rapide"><b>Démarrage rapide</b></a> ·
  <a href="#-architecture"><b>Architecture</b></a> ·
  <a href="#-stack-technique"><b>Stack</b></a> ·
  <a href="#-comment-ça-marche-en-détail"><b>Fonctionnement</b></a> ·
  <a href="#-build--déploiement"><b>Build</b></a>
</p>

</div>

---

## ✨ Ce que fait l'app

| | |
|---|---|
| 📅 **Planning auto** | Choisis une durée (1 jour → 1 semaine), un nombre de repas/jour, un temps de préparation et un régime → l'app construit le planning complet. |
| 🌍 **Tout en français** | Les recettes viennent d'une API anglophone. Titres, ingrédients, unités et étapes de préparation sont traduits automatiquement. |
| ⚖️ **Unités métriques** | `2 pounds` → `907 g`, `1 cup` → `237 ml`. Plus de conversion mentale au supermarché. |
| 👨‍👩‍👧 **Mise à l'échelle** | Une recette prévue pour 4 est recalculée pour la taille réelle de ton foyer. |
| 🧺 **Liste de courses** | Générée depuis le planning, regroupée par recette, avec cases à cocher persistantes. |
| 🍳 **Fiches recettes** | Photo, temps, portions, ingrédients illustrés et étapes de préparation. |
| 💾 **Cache local** | Une recette traduite une fois ne l'est jamais deux fois → quota API préservé, app utilisable hors-ligne sur l'existant. |
| 🔐 **Zéro clé dans l'app** | Les clés API vivent dans un Worker Cloudflare, pas dans le bundle. |

---

## 🧱 Stack technique

### Application mobile

| Techno | Version | Rôle |
|---|---|---|
| [**React Native**](https://reactnative.dev) | `0.81.5` | Framework UI natif iOS / Android |
| [**Expo**](https://expo.dev) | SDK `54` | Toolchain, build, OTA updates |
| [**React**](https://react.dev) | `19.1` | Bibliothèque de rendu |
| [**TypeScript**](https://www.typescriptlang.org) | `5.3` — `strict: true` | Typage de bout en bout |
| [**Expo Router**](https://docs.expo.dev/router/introduction/) | `~6.0` | Navigation par fichiers (tabs) |
| [**expo-sqlite**](https://docs.expo.dev/versions/latest/sdk/sqlite/) | `~16.0` | Base locale (cache recettes, plannings, listes) |
| [**AsyncStorage**](https://react-native-async-storage.github.io/async-storage/) | `2.2` | Préférences du foyer |
| [**expo-updates**](https://docs.expo.dev/versions/latest/sdk/updates/) | `~29.0` | Mises à jour OTA sans repasser par les stores |
| **New Architecture** | activée | Fabric + TurboModules (`newArchEnabled: true`) |

> 🎨 Aucune librairie de composants : l'UI est écrite à la main sur un design system
> maison ([src/theme.ts](src/theme.ts)) — palette vert sauge + safran, `spacing`,
> `radius` et `typography` centralisés.

### Backend / proxy

| Techno | Rôle |
|---|---|
| [**Cloudflare Workers**](https://workers.cloudflare.com) | Proxy edge qui détient les clés API |
| [**Wrangler**](https://developers.cloudflare.com/workers/wrangler/) `4.x` | Dev local + déploiement + gestion des secrets |
| **Workers Observability** | Logs activés à 100 % d'échantillonnage |

### APIs externes

| Service | Usage | Plan gratuit |
|---|---|---|
| [**Spoonacular**](https://spoonacular.com/food-api) | Recettes, ingrédients, étapes, photos | Quota de points / jour |
| [**DeepL**](https://www.deepl.com/pro-api) | Traduction EN → FR | 500 000 caractères / mois |

### Outillage

| | |
|---|---|
| **EAS Build** | Builds cloud Android / iOS (canaux `development`, `preview`, `production`) |
| **EAS Update** | Canaux OTA alignés sur les profils de build |
| **Babel** | `babel-preset-expo` |

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     📱  APP  (Expo / RN)                     │
│                                                             │
│   app/(tabs)/            src/services/        src/utils/    │
│   ├── index      Planning ├── spoonacular     ├── mealPlan  │
│   ├── courses    Liste    ├── deepl           │   Generator │
│   └── settings   Réglages ├── recipeManager   ├── shopping  │
│                           ├── database  ◄──┐  │   List Gen. │
│                           └── preferences   │  └── units     │
│                                             │                │
│                                    💾 SQLite + AsyncStorage  │
└───────────────────────────┬─────────────────────────────────┘
                            │  HTTPS  (aucune clé API)
                            ▼
              ┌──────────────────────────────┐
              │  ☁️ Cloudflare Worker (proxy) │
              │  secrets: SPOONACULAR_API_KEY │
              │           DEEPL_API_KEY       │
              └───────┬──────────────┬────────┘
                      │              │
                      ▼              ▼
              🍽 Spoonacular      🌍 DeepL
```

### Découpage des responsabilités

| Couche | Fichiers | Responsabilité |
|---|---|---|
| **Écrans** | [app/(tabs)/](app/) | UI et état local uniquement |
| **Services** | [src/services/](src/services/) | I/O : réseau, SQLite, AsyncStorage |
| **Logique métier** | [src/utils/](src/utils/) | Génération du planning, de la liste, conversion d'unités |
| **Types** | [src/types/index.ts](src/types/index.ts) | Contrats partagés (`RawRecipe` → `Recipe` → `MealPlan` → `ShoppingList`) |
| **Design system** | [src/theme.ts](src/theme.ts) | Couleurs, espacements, rayons, typographie |

Un détail de conception important : le type [`RawRecipe`](src/types/index.ts) représente
la donnée **brute et anglaise** de Spoonacular, `Recipe` la donnée **traduite et
métrique** mise en cache. La frontière entre les deux est
[`recipeManager.ts`](src/services/recipeManager.ts) — c'est le seul endroit qui parle
à DeepL.

---

## 🚀 Démarrage rapide

### Prérequis

- **Node.js** 18+
- L'app **Expo Go** sur ton téléphone, ou un émulateur Android / simulateur iOS
- Un compte **Cloudflare** (gratuit) pour le proxy

### 1 · Récupérer les clés API (gratuites)

<table>
<tr><td width="50%">

**Spoonacular**
[spoonacular.com/food-api/console](https://spoonacular.com/food-api/console#Dashboard)

Plan gratuit, quota de points par jour — largement suffisant pour un usage familial.

</td><td width="50%">

**DeepL**
[deepl.com/pro-api](https://www.deepl.com/pro-api)

Choisis **API Free** : 500 000 caractères/mois. Ta clé se termine par `:fx`.

</td></tr>
</table>

### 2 · Lancer le proxy

Les clés ne vivent **jamais** dans l'app. Elles vivent dans le Worker.

```bash
cd worker
npm install
cp .dev.vars.example .dev.vars    # puis renseigne tes deux clés
npm run dev                       # → http://localhost:8787
```

📖 Détails, déploiement et options de sécurité : [worker/README.md](worker/README.md)

### 3 · Lancer l'app

```bash
npm install
cp .env.example .env              # renseigne EXPO_PUBLIC_API_PROXY_URL
npx expo start
```

Puis scanne le QR code avec Expo Go.

```env
# .env — une seule variable, et ce n'est pas un secret
EXPO_PUBLIC_API_PROXY_URL=http://localhost:8787
```

> [!WARNING]
> Sur un **téléphone physique**, `localhost` désigne le téléphone, pas ton PC.
> Utilise l'IP locale de ta machine (`http://192.168.1.20:8787`) ou déploie le Worker.

> [!TIP]
> Après modification du `.env`, redémarre avec le cache vidé : `npx expo start -c`.

### Scripts disponibles

| Racine | | `worker/` | |
|---|---|---|---|
| `npm start` | Serveur de dev Expo | `npm run dev` | Worker en local (`:8787`) |
| `npm run android` | Ouvre sur Android | `npm run deploy` | Déploie sur Cloudflare |
| `npm run ios` | Ouvre sur iOS | `npm run typecheck` | `tsc --noEmit` |
| `npm run web` | Version web | | |

---

## 🔍 Comment ça marche en détail

### Génération d'un planning

```
   Réglages du foyer  ─┐
   (personnes, durée,  │
    repas/jour, temps, │
    régime)            │
                       ▼
       ①  Spoonacular /complexSearch  (pool = 2× les repas nécessaires,
          filtré main course + durée + régime, sort=random)
                       │
       ②  Filtrage client : on écarte desserts, boissons,
          cocktails, sauces, amuse-bouches
                       │
       ③  Répartition : repas 1 → recettes taguées "lunch",
          repas 2 → "dinner", suivants → indifférent.
          On privilégie les recettes non encore utilisées.
                       │
       ④  Conversion des unités → métrique  (units.ts)
                       │
       ⑤  Traduction DeepL : UN seul appel par recette
          [titre, ingrédients, unités uniques, étapes]
                       │
       ⑥  Cache SQLite  →  planning affiché
```

Trois optimisations valent d'être signalées, parce qu'elles conditionnent la
tenue des quotas gratuits :

1. **`fillIngredients=true` sur la recherche** — les ingrédients arrivent avec les
   résultats, donc pas besoin d'un appel `/{id}/information` par recette (**~2× moins
   de points Spoonacular**).
2. **Un seul appel DeepL par recette** — titre, ingrédients, unités et étapes sont
   envoyés dans un lot unique, et seules les **unités distinctes non vides** sont
   traduites.
3. **Les unités métriques ne partent pas chez DeepL** — `g`, `kg`, `ml`, `L` s'écrivent
   pareil en français. Seules les unités restantes (`clove`, `can`…) sont traduites.

### Liste de courses

Les ingrédients sont **regroupés par recette**, pas fusionnés entre recettes — pour
qu'on voie au marché à quoi sert chaque article. Deux facteurs d'échelle s'appliquent :

```
quantité finale = quantité recette
                × occurrences dans le planning
                × (personnes du foyer / portions de la recette)
```

L'état des cases à cocher est persisté dans SQLite : la liste survit à la fermeture
de l'app.

### Modèle de données local (SQLite)

```
recipes ────────────┐  id, title, image, servings, readyInMinutes,
                    │  ingredients (JSON), instructions (JSON), cachedAt
                    │
meal_plans ─────────┤  id, createdAt, durationDays, mealsPerDay, peopleCount
     │              │
     └─ planned_meals   id, mealPlanId, recipeId, dayIndex, mealSlot
                    │
shopping_lists ─────┘  id, mealPlanId, createdAt, items (JSON des sections)
```

Le schéma se crée au premier lancement et se migre tout seul (`ALTER TABLE` idempotents
dans [database.ts](src/services/database.ts)) — pas de perte de données entre versions.

### Préférences du foyer

Stockées en une clé JSON dans AsyncStorage (`shopping-family.preferences`), fusionnées
avec les valeurs par défaut à la lecture : ajouter une préférence dans une future
version ne casse pas les installations existantes.

---

## 🔐 Sécurité des clés API

<table>
<tr><th>❌ Sans proxy</th><th>✅ Avec proxy</th></tr>
<tr><td>

Les clés sont dans le bundle JS.
N'importe qui peut décompresser l'APK,
les extraire et consommer ton quota
— ou les utiliser ailleurs.

</td><td>

Le bundle ne contient qu'une **URL publique**.
Les clés sont des secrets Wrangler côté edge.
Tu peux les faire tourner **sans republier l'app**.

</td></tr>
</table>

Ce que le proxy **ne** résout **pas** : il reste publiquement accessible. Qui trouve
l'URL peut consommer ton quota (mais uniquement vers Spoonacular/DeepL — ce n'est pas
un open proxy). Deux garde-fous optionnels sont prévus :

| Mécanisme | Effet |
|---|---|
| `ALLOWED_ORIGIN` (var) | Restreint le CORS à ton domaine — bloque l'usage depuis un autre site web |
| `PROXY_ACCESS_TOKEN` (secret) | Exige un en-tête `X-Proxy-Token`. ⚠️ Ce jeton est lui aussi dans le bundle : dissuasif, pas étanche |
| Cloudflare **Rate Limiting** / **WAF** | Le vrai verrouillage, si besoin |

Le Worker ignore volontairement toute clé envoyée par le client : lui seul décide de
l'authentification amont. La comparaison du jeton utilise `crypto.subtle.timingSafeEqual`.

---

## 📦 Build & déploiement

### Worker

```bash
cd worker
npx wrangler login
npx wrangler secret put SPOONACULAR_API_KEY
npx wrangler secret put DEEPL_API_KEY
npm run deploy
```

Wrangler renvoie l'URL publique (`https://shopping-family-proxy.<compte>.workers.dev`)
à reporter dans `EXPO_PUBLIC_API_PROXY_URL`.

### App — EAS Build

Trois profils sont configurés dans [eas.json](eas.json), chacun avec son canal OTA :

| Profil | Distribution | Sortie | Canal |
|---|---|---|---|
| `development` | interne | dev client | `development` |
| `preview` | interne | **APK** Android | `preview` |
| `production` | stores | AAB / IPA, `autoIncrement` | `production` |

```bash
npx eas build --profile preview  --platform android   # APK à installer directement
npx eas build --profile production --platform all
npx eas update --branch production                    # push OTA, sans rebuild
```

Les profils `preview` et `production` injectent l'URL du Worker déployé au moment du
build. Le versionnage est **remote** (`appVersionSource: "remote"`) : c'est EAS qui
tient le compteur de build.

---

## ⚠️ Point d'attention : CGU Spoonacular

Les conditions d'utilisation de Spoonacular demandent de ne pas mettre les données en
cache plus de **1 heure** avant rafraîchissement. Ce projet met les recettes traduites
en cache **de façon persistante** pour préserver les quotas DeepL et Spoonacular.

C'est un choix pragmatique assumé pour une app perso à faible volume, mais ce n'est pas
strictement conforme. Pour se remettre en conformité, il faudrait ajouter une purge
automatique du cache après 1 h dans [database.ts](src/services/database.ts).

---

## 🗺 Améliorations possibles

- [ ] Choisir soi-même ses recettes (recherche + favoris) plutôt que génération aléatoire
- [ ] Filtres supplémentaires : sans gluten, budget, allergènes
- [ ] Édition manuelle de la liste de courses (ajouter un article hors recette)
- [ ] Export / partage de la liste
- [ ] Regroupement des ingrédients par rayon de supermarché
- [ ] Historique des plannings (l'app n'affiche que le plus récent)
- [ ] Purge du cache à 1 h pour conformité Spoonacular

---

## 🗂 Structure du dépôt

```
shopping-family/
├── app/                      # Routes Expo Router
│   ├── _layout.tsx           # Stack racine + StatusBar
│   └── (tabs)/
│       ├── _layout.tsx       # Barre d'onglets
│       ├── index.tsx         # 📅 Planning
│       ├── courses.tsx       # 🧺 Liste de courses
│       └── settings.tsx      # ⚙️ Réglages
├── src/
│   ├── components/
│   │   └── RecipeDetailModal.tsx
│   ├── services/             # I/O : réseau, SQLite, préférences
│   ├── utils/                # Logique métier pure
│   ├── types/index.ts        # Contrats de données
│   └── theme.ts              # Design system
├── worker/                   # ☁️ Proxy Cloudflare
│   ├── src/index.ts
│   ├── wrangler.jsonc
│   └── README.md
├── app.json                  # Config Expo
├── eas.json                  # Profils de build
└── .env.example
```

---

<div align="center">
<sub>Projet personnel · React Native + Expo + Cloudflare Workers</sub>
</div>
