# shopping-family-proxy

Proxy Cloudflare Worker qui garde les clés API **Spoonacular** et **DeepL** côté serveur.
L'app ne connaît que l'URL du proxy — les clés ne sont jamais embarquées dans le bundle.

## Routes

| Requête app                          | Redirigée vers                                 |
| ------------------------------------ | ---------------------------------------------- |
| `GET  /spoonacular/recipes/...`      | `https://api.spoonacular.com/...` (+ `apiKey`) |
| `POST /deepl/v2/translate`           | `https://api(-free).deepl.com/...` (+ `Authorization`) |
| `GET  /health`                       | `{ "ok": true }`                               |

## Prérequis

- Un compte Cloudflare (gratuit) : https://dash.cloudflare.com/sign-up
- Node.js installé

## 1. Installer les dépendances

```bash
cd worker
npm install
```

## 2. Dev local

Copie `.dev.vars.example` en `.dev.vars` et renseigne tes clés (ce fichier est gitignoré) :

```
SPOONACULAR_API_KEY=ta_cle_spoonacular
DEEPL_API_KEY=ta_cle_deepl        # se termine par ":fx" si compte Free
```

Puis lance le Worker :

```bash
npm run dev        # écoute sur http://localhost:8787
```

Dans l'app, `.env` contient déjà `EXPO_PUBLIC_API_PROXY_URL=http://localhost:8787`.

> ⚠️ Sur un **téléphone physique**, `localhost` pointe vers le téléphone, pas ton PC.
> Remplace par l'IP de ta machine (ex: `http://192.168.1.20:8787`) ou déploie (étape 3).

## 3. Déploiement en production

```bash
# Connexion à Cloudflare (ouvre le navigateur)
npx wrangler login

# Pose les clés comme SECRETS (jamais dans le code / la config)
npx wrangler secret put SPOONACULAR_API_KEY
npx wrangler secret put DEEPL_API_KEY
# Optionnel : jeton d'accès partagé (voir plus bas)
# npx wrangler secret put PROXY_ACCESS_TOKEN

# Déploie
npm run deploy
```

Wrangler affiche l'URL publique, du type :
`https://shopping-family-proxy.<ton-compte>.workers.dev`

Renseigne-la dans le `.env` de l'app :

```
EXPO_PUBLIC_API_PROXY_URL=https://shopping-family-proxy.<ton-compte>.workers.dev
```

Puis relance Expo avec le cache vidé : `npx expo start -c`.

## Sécurité — ce que ce proxy résout (et ne résout pas)

✅ **Les clés ne sont plus dans le bundle.** Personne ne peut les extraire de l'app
ni les réutiliser ailleurs. Tu peux les faire tourner sans republier l'app.

⚠️ **Le proxy reste public.** Quelqu'un qui trouve l'URL peut consommer ton quota
(mais uniquement vers Spoonacular/DeepL, pas un open-proxy vers tout Internet).
Pour limiter ça :

- **`ALLOWED_ORIGIN`** (dans `wrangler.jsonc`) : restreint le CORS à ton site web.
  Sans effet pour l'app native (pas de CORS), mais bloque l'usage depuis un autre site.
- **`PROXY_ACCESS_TOKEN`** (secret optionnel) : si défini, chaque requête doit envoyer
  l'en-tête `X-Proxy-Token`. Note : ce jeton est lui aussi dans le bundle, donc extractible ;
  il ne fait que dissuader l'usage casual.
- Pour un vrai verrouillage : Cloudflare **Rate Limiting** / **WAF** sur la route du Worker.
