// L'URL diffère entre clé Free (se termine par ":fx") et clé Pro
function getBaseUrl(apiKey: string) {
  return apiKey.endsWith(':fx')
    ? 'https://api-free.deepl.com'
    : 'https://api.deepl.com';
}

function apiKeyOrThrow(): string {
  const key = process.env.EXPO_PUBLIC_DEEPL_API_KEY;
  if (!key) {
    throw new Error(
      "Clé API DeepL manquante. Ajoute EXPO_PUBLIC_DEEPL_API_KEY dans le fichier .env, puis relance le serveur."
    );
  }
  return key;
}

// Traduit plusieurs textes en un seul appel (économise le quota + plus rapide)
export async function translateBatch(texts: string[]): Promise<string[]> {
  if (texts.length === 0) return [];
  const apiKey = apiKeyOrThrow();
  const baseUrl = getBaseUrl(apiKey);

  const res = await fetch(`${baseUrl}/v2/translate`, {
    method: 'POST',
    headers: {
      Authorization: `DeepL-Auth-Key ${apiKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams([
      ...texts.map((t) => ['text', t] as [string, string]),
      ['target_lang', 'FR'],
      ['source_lang', 'EN'],
    ]).toString(),
  });

  if (!res.ok) throw new Error(`Erreur DeepL (${res.status})`);
  const data = await res.json();
  return data.translations.map((t: any) => t.text as string);
}

export async function translateOne(text: string): Promise<string> {
  const [result] = await translateBatch([text]);
  return result;
}
