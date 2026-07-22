import { proxyBaseUrl } from './proxy';

// On passe par le proxy Worker : la clé DeepL et le choix de l'endpoint
// (Free vs Pro) sont gérés côté serveur, jamais dans le bundle.
const BASE_URL = `${proxyBaseUrl()}/deepl`;

// Traduit plusieurs textes en un seul appel (économise le quota + plus rapide)
export async function translateBatch(texts: string[]): Promise<string[]> {
  if (texts.length === 0) return [];

  const res = await fetch(`${BASE_URL}/v2/translate`, {
    method: 'POST',
    headers: {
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
