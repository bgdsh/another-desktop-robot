/**
 * Unit tests for MiniMax service - validates response parsing, error handling,
 * and agent tool loop logic without hitting real APIs.
 */

const mockFetch = jest.fn();
global.fetch = mockFetch as any;

jest.mock('../../config/secrets', () => ({
  MINIMAX_CONFIG: {
    anthropicBaseUrl: 'https://api.minimax.io/anthropic',
    apiBaseUrl: 'https://api.minimax.io',
    apiKey: 'test-api-key-12345',
    textModel: 'MiniMax-M2.7' as const,
    ttsModel: 'speech-2.8-hd',
    ttsVoiceId: 'Chinese (Mandarin)_Cute_Spirit',
    asrBaseUrl: '',
    asrApiKey: '',
    asrModel: 'gpt-4o-mini-transcribe',
  },
}));

import {
  createMiniMaxReply,
  createMiniMaxAgentReply,
  createMiniMaxSpeech,
  createMiniMaxVisionAnalysis,
  MINIMAX_MODELS,
  MINIMAX_DEFAULTS,
} from '../minimax';

beforeEach(() => {
  mockFetch.mockReset();
});

describe('MINIMAX_MODELS', () => {
  it('should contain expected model names', () => {
    expect(MINIMAX_MODELS).toContain('MiniMax-M2.7');
    expect(MINIMAX_MODELS).toContain('MiniMax-M2.5');
    expect(MINIMAX_MODELS.length).toBeGreaterThanOrEqual(5);
  });
});

describe('MINIMAX_DEFAULTS', () => {
  it('should have valid default values', () => {
    expect(MINIMAX_DEFAULTS.anthropicBaseUrl).toMatch(/^https:\/\//);
    expect(MINIMAX_DEFAULTS.apiBaseUrl).toMatch(/^https:\/\//);
    expect(MINIMAX_DEFAULTS.textModel).toBe('MiniMax-M2.7');
    expect(MINIMAX_DEFAULTS.maxTokens).toBeGreaterThan(0);
  });
});

describe('createMiniMaxReply', () => {
  it('should return text from a simple response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content: [{ type: 'text', text: 'Hello there!' }],
        }),
    });

    const result = await createMiniMaxReply({
      messages: [{ role: 'user', content: 'Say hello' }],
    });

    expect(result).toBe('Hello there!');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.minimax.io/anthropic/v1/messages');
    expect(options.method).toBe('POST');
    expect(options.headers['Authorization']).toBe('Bearer test-api-key-12345');
    expect(options.headers['anthropic-version']).toBe('2023-06-01');
  });

  it('should concatenate multiple text blocks', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content: [
            { type: 'text', text: 'Part 1. ' },
            { type: 'text', text: 'Part 2.' },
          ],
        }),
    });

    const result = await createMiniMaxReply({
      messages: [{ role: 'user', content: 'test' }],
    });

    expect(result).toBe('Part 1. Part 2.');
  });

  it('should throw on HTTP error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () =>
        JSON.stringify({ error: { message: 'Invalid API key' } }),
    });

    await expect(
      createMiniMaxReply({
        messages: [{ role: 'user', content: 'test' }],
      }),
    ).rejects.toThrow(/Invalid API key/);
  });

  it('should throw on non-JSON response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 502,
      text: async () => '<html>Bad Gateway</html>',
    });

    await expect(
      createMiniMaxReply({
        messages: [{ role: 'user', content: 'test' }],
      }),
    ).rejects.toThrow(/HTTP 502/);
  });
});

describe('createMiniMaxAgentReply', () => {
  it('should handle tool_use → tool_result loop', async () => {
    // First call: model requests web_search tool
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content: [
            { type: 'text', text: 'Let me search for that.' },
            {
              type: 'tool_use',
              id: 'tool_1',
              name: 'web_search',
              input: { query: 'weather today' },
            },
          ],
        }),
    });

    // web_search fetch (DuckDuckGo HTML)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        '<html><a class="result__a" href="/url?uddg=https%3A%2F%2Fweather.com">Weather Today</a></html>',
    });

    // Second call: model provides final answer
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content: [{ type: 'text', text: 'The weather is sunny.' }],
        }),
    });

    const result = await createMiniMaxAgentReply({
      messages: [{ role: 'user', content: 'What is the weather today?' }],
    });

    expect(result.text).toBe('The weather is sunny.');
    expect(result.toolEvents).toHaveLength(1);
    expect(result.toolEvents[0].name).toBe('web_search');
    expect(result.toolEvents[0].input).toEqual({ query: 'weather today' });
    expect(result.messages.length).toBeGreaterThan(1);
  });

  it('should respect maxToolRounds limit', async () => {
    // Always return tool_use to test the limit
    const toolResponse = {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content: [
            { type: 'text', text: 'Searching...' },
            {
              type: 'tool_use',
              id: 'tool_1',
              name: 'web_search',
              input: { query: 'test' },
            },
          ],
        }),
    };

    // DuckDuckGo HTML returns results so it won't fall through to JSON API
    const searchResponse = {
      ok: true,
      status: 200,
      text: async () =>
        '<html><a class="result__a" href="/l/?uddg=https%3A%2F%2Fexample.com">Result</a></html>',
    };

    // maxToolRounds = 1: 2 message calls (round 0 + round 1)
    mockFetch
      .mockResolvedValueOnce(toolResponse) // round 0
      .mockResolvedValueOnce(searchResponse) // web search HTML
      .mockResolvedValueOnce(toolResponse); // round 1 (max reached, returns)

    const result = await createMiniMaxAgentReply({
      messages: [{ role: 'user', content: 'test' }],
      maxToolRounds: 1,
    });

    expect(result.text).toBe('Searching...');
  });

  it('should skip thinking blocks in text extraction', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          content: [
            { type: 'thinking', thinking: 'internal thought' },
            { type: 'text', text: 'Visible answer' },
          ],
        }),
    });

    const result = await createMiniMaxAgentReply({
      messages: [{ role: 'user', content: 'test' }],
    });

    expect(result.text).toBe('Visible answer');
  });
});

describe('createMiniMaxSpeech', () => {
  it('should return audio URL on success', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 0 },
          data: { audio: 'https://cdn.minimax.io/audio/abc123.mp3' },
        }),
    });

    const audioUrl = await createMiniMaxSpeech('测试文本');

    expect(audioUrl).toBe('https://cdn.minimax.io/audio/abc123.mp3');

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.minimax.io/v1/t2a_v2');
    const body = JSON.parse(options.body);
    expect(body.text).toBe('测试文本');
    expect(body.model).toBe('speech-2.8-hd');
    expect(body.voice_setting.voice_id).toBe('Chinese (Mandarin)_Cute_Spirit');
  });

  it('should throw on TTS error status', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 1001, status_msg: 'Quota exceeded' },
        }),
    });

    await expect(createMiniMaxSpeech('test')).rejects.toThrow(/Quota exceeded/);
  });

  it('should throw when audio field is missing', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 0 },
          data: {},
        }),
    });

    await expect(createMiniMaxSpeech('test')).rejects.toThrow(
      /did not include audio/,
    );
  });
});

describe('createMiniMaxVisionAnalysis', () => {
  it('should return content on success', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 0 },
          content: '这是一张红色图片。',
        }),
    });

    const result = await createMiniMaxVisionAnalysis({
      imageBase64: 'dGVzdA==',
      prompt: '描述这张图片',
    });

    expect(result).toBe('这是一张红色图片。');

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.minimax.io/v1/coding_plan/vlm');
    const body = JSON.parse(options.body);
    expect(body.image_url).toMatch(/^data:image\/jpeg;base64,/);
    expect(body.prompt).toBe('描述这张图片');
  });

  it('should throw on VLM error status', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 2003, status_msg: 'Invalid image' },
        }),
    });

    await expect(
      createMiniMaxVisionAnalysis({ imageBase64: 'bad' }),
    ).rejects.toThrow(/Invalid image/);
  });

  it('should throw when content is empty', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 0 },
          content: '',
        }),
    });

    await expect(
      createMiniMaxVisionAnalysis({ imageBase64: 'test' }),
    ).rejects.toThrow(/did not include content/);
  });

  it('should use default prompt when not provided', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          base_resp: { status_code: 0 },
          content: '照片内容',
        }),
    });

    await createMiniMaxVisionAnalysis({ imageBase64: 'test' });

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.prompt).toContain('简洁描述');
  });
});
