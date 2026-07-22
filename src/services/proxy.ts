// URL de base du proxy Cloudflare Worker qui détient les clés API.
// C'est une simple URL publique (pas un secret) : elle peut vivre dans le bundle.
// Défini via EXPO_PUBLIC_API_PROXY_URL dans le fichier .env.
export function proxyBaseUrl(): string {
  const base = process.env.EXPO_PUBLIC_API_PROXY_URL;
  if (!base) {
    throw new Error(
      "URL du proxy manquante. Ajoute EXPO_PUBLIC_API_PROXY_URL dans le fichier .env " +
        "(ex: https://shopping-family-proxy.<compte>.workers.dev), puis relance le serveur."
    );
  }
  return base.replace(/\/$/, '');
}
