/**
 * Unit tests for web search service.
 */

const mockFetch = jest.fn();
global.fetch = mockFetch as any;

import { webSearch, WebSearchResult } from '../webSearch';

beforeEach(() => {
  mockFetch.mockReset();
});

describe('webSearch', () => {
  it('should parse DuckDuckGo HTML results', async () => {
    const html = `
      <html>
        <a class="result__a" href="/l/?uddg=https%3A%2F%2Fexample.com%2Fpage1">First Result</a>
        <a class="result__a" href="/l/?uddg=https%3A%2F%2Fexample.com%2Fpage2">Second Result</a>
      </html>
    `;

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => html,
    });

    const result = await webSearch('test query');

    expect(result.query).toBe('test query');
    expect(result.relatedTopics).toHaveLength(2);
    expect(result.relatedTopics[0].title).toBe('First Result');
    expect(result.relatedTopics[0].url).toBe('https://example.com/page1');
    expect(result.relatedTopics[1].title).toBe('Second Result');
    expect(result.relatedTopics[1].url).toBe('https://example.com/page2');
  });

  it('should fall back to JSON API when HTML has no results', async () => {
    // HTML search returns no results
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => '<html></html>',
    });

    // JSON API response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        AbstractText: 'Test is a concept',
        AbstractURL: 'https://en.wikipedia.org/wiki/Test',
        Answer: '',
        RelatedTopics: [
          { Text: 'Related topic 1', FirstURL: 'https://example.com/1' },
          { Text: 'Related topic 2', FirstURL: 'https://example.com/2' },
        ],
      }),
    });

    const result = await webSearch('test');

    expect(result.query).toBe('test');
    expect(result.abstractText).toBe('Test is a concept');
    expect(result.abstractUrl).toBe('https://en.wikipedia.org/wiki/Test');
    expect(result.relatedTopics.length).toBeGreaterThan(0);
  });

  it('should decode HTML entities in results', async () => {
    const html = `
      <html>
        <a class="result__a" href="/l/?uddg=https%3A%2F%2Fexample.com">Tom &amp; Jerry&#x27;s &quot;Show&quot;</a>
      </html>
    `;

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => html,
    });

    const result = await webSearch('test');

    expect(result.relatedTopics[0].title).toBe("Tom & Jerry's \"Show\"");
  });

  it('should limit HTML results to 5', async () => {
    const links = Array.from(
      { length: 10 },
      (_, i) =>
        `<a class="result__a" href="/l/?uddg=https%3A%2F%2Fexample.com%2F${i}">Result ${i}</a>`,
    ).join('\n');

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => `<html>${links}</html>`,
    });

    const result = await webSearch('test');
    expect(result.relatedTopics.length).toBeLessThanOrEqual(5);
  });

  it('should throw on JSON API HTTP error', async () => {
    // HTML search fails gracefully
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      text: async () => 'Forbidden',
    });

    // JSON API also fails
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({}),
    });

    await expect(webSearch('test')).rejects.toThrow(/Web search failed/);
  });

  it('should handle nested RelatedTopics with Topics field', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => '<html></html>',
    });

    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        AbstractText: '',
        RelatedTopics: [
          {
            Topics: [
              { Text: 'Nested topic', FirstURL: 'https://example.com/nested' },
            ],
          },
          { Text: 'Top level topic', FirstURL: 'https://example.com/top' },
        ],
      }),
    });

    const result = await webSearch('test');

    const titles = result.relatedTopics.map(t => t.title);
    expect(titles).toContain('Nested topic');
    expect(titles).toContain('Top level topic');
  });
});
