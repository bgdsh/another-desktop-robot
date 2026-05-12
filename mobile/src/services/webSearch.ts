export type WebSearchResult = {
  query: string;
  abstractText?: string;
  abstractUrl?: string;
  answer?: string;
  relatedTopics: Array<{
    title: string;
    url?: string;
  }>;
};

export async function webSearch(query: string): Promise<WebSearchResult> {
  const htmlResults = await searchDuckDuckGoHtml(query);
  if (htmlResults.length > 0) {
    return {
      query,
      relatedTopics: htmlResults,
    };
  }

  const response = await fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`);

  if (!response.ok) {
    throw new Error(`Web search failed: HTTP ${response.status}`);
  }

  const payload = await response.json();
  return {
    query,
    abstractText: payload.AbstractText || undefined,
    abstractUrl: payload.AbstractURL || undefined,
    answer: payload.Answer || undefined,
    relatedTopics: flattenRelatedTopics(payload.RelatedTopics).slice(0, 5),
  };
}

async function searchDuckDuckGoHtml(query: string) {
  const response = await fetch(`https://duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
  if (!response.ok) return [];

  const html = await response.text();
  const results: Array<{ title: string; url?: string }> = [];
  const resultPattern = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>(.*?)<\/a>/g;
  let match: RegExpExecArray | null;

  while ((match = resultPattern.exec(html)) && results.length < 5) {
    results.push({
      title: decodeHtml(stripTags(match[2])),
      url: normalizeDuckDuckGoUrl(decodeHtml(match[1])),
    });
  }

  return results;
}

function flattenRelatedTopics(items: unknown): Array<{ title: string; url?: string }> {
  if (!Array.isArray(items)) return [];

  return items.flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    if ('Topics' in item) {
      return flattenRelatedTopics((item as { Topics?: unknown }).Topics);
    }

    const topic = item as { Text?: unknown; FirstURL?: unknown };
    if (typeof topic.Text !== 'string') return [];
    return [
      {
        title: topic.Text,
        url: typeof topic.FirstURL === 'string' ? topic.FirstURL : undefined,
      },
    ];
  });
}

function stripTags(value: string) {
  return value.replace(/<[^>]+>/g, '');
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function normalizeDuckDuckGoUrl(value: string) {
  const match = value.match(/[?&]uddg=([^&]+)/);
  if (match) return decodeURIComponent(match[1]);
  return value;
}
