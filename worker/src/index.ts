/**
 * Proxy API pour shopping-family.
 *
 * But : garder les clés Spoonacular et DeepL côté serveur (secrets Wrangler)
 * pour qu'elles ne soient JAMAIS embarquées dans le bundle de l'app.
 *
 * Routes :
 *   GET/POST /spoonacular/*  ->  https://api.spoonacular.com/*   (+ apiKey injecté)
 *   POST     /deepl/*        ->  https://api(-free).deepl.com/*  (+ Authorization injecté)
 *   GET      /health         ->  { ok: true }
 *
 * Les clés client éventuelles (apiKey, Authorization) sont ignorées : seul le
 * Worker décide de l'authentification amont.
 */

interface Env {
  /** Clé Spoonacular — `wrangler secret put SPOONACULAR_API_KEY` */
  SPOONACULAR_API_KEY: string;
  /** Clé DeepL — `wrangler secret put DEEPL_API_KEY` (se termine par ":fx" si Free) */
  DEEPL_API_KEY: string;
  /** Origine autorisée pour le CORS (défaut "*"). Ex: "https://mon-app.example". Défini dans wrangler.jsonc > vars. */
  ALLOWED_ORIGIN?: string;
  /**
   * Jeton d'accès optionnel. Si défini, chaque requête doit fournir
   * l'en-tête `X-Proxy-Token`. Limite l'abus casual du proxy (voir README).
   * `wrangler secret put PROXY_ACCESS_TOKEN`
   */
  PROXY_ACCESS_TOKEN?: string;
}

const SPOONACULAR_UPSTREAM = "https://api.spoonacular.com";

function corsHeaders(origin: string): HeadersInit {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Proxy-Token",
    "Access-Control-Max-Age": "86400",
  };
}

function json(body: unknown, status: number, origin: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
  });
}

// Comparaison à temps constant pour éviter les timing side-channels.
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.byteLength !== bb.byteLength) return false;
  return crypto.subtle.timingSafeEqual(ab, bb);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = env.ALLOWED_ORIGIN ?? "*";

    // Préflight CORS
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);

    if (url.pathname === "/" || url.pathname === "/health") {
      return json({ ok: true, service: "shopping-family-proxy" }, 200, origin);
    }

    // Garde optionnelle par jeton partagé
    if (env.PROXY_ACCESS_TOKEN) {
      const token = request.headers.get("X-Proxy-Token") ?? "";
      if (!safeEqual(token, env.PROXY_ACCESS_TOKEN)) {
        return json({ error: "Unauthorized" }, 401, origin);
      }
    }

    try {
      let upstream: Response;
      if (url.pathname.startsWith("/spoonacular/")) {
        upstream = await proxySpoonacular(url, request, env);
      } else if (url.pathname.startsWith("/deepl/")) {
        upstream = await proxyDeepl(url, request, env);
      } else {
        return json({ error: "Not found" }, 404, origin);
      }

      // On relaie la réponse en streaming (best practice : pas de buffering).
      const headers = new Headers(upstream.headers);
      for (const [k, v] of Object.entries(corsHeaders(origin))) headers.set(k, v as string);
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers,
      });
    } catch (err) {
      return json({ error: "Proxy error", detail: String(err) }, 502, origin);
    }
  },
} satisfies ExportedHandler<Env>;

async function proxySpoonacular(url: URL, request: Request, env: Env): Promise<Response> {
  const path = url.pathname.slice("/spoonacular".length); // garde le "/" de tête
  const target = new URL(SPOONACULAR_UPSTREAM + path);
  // Recopie les query params du client, puis force notre clé.
  url.searchParams.forEach((value, key) => {
    if (key !== "apiKey") target.searchParams.append(key, value);
  });
  target.searchParams.set("apiKey", env.SPOONACULAR_API_KEY);

  return fetch(target.toString(), { method: request.method });
}

async function proxyDeepl(url: URL, request: Request, env: Env): Promise<Response> {
  const key = env.DEEPL_API_KEY;
  const base = key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";
  const path = url.pathname.slice("/deepl".length);
  const target = new URL(base + path + url.search);

  const headers = new Headers();
  const contentType = request.headers.get("Content-Type");
  if (contentType) headers.set("Content-Type", contentType);
  headers.set("Authorization", `DeepL-Auth-Key ${key}`);

  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";
  return fetch(target.toString(), {
    method,
    headers,
    body: hasBody ? await request.text() : undefined,
  });
}
