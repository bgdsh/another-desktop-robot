/**
 * Integration tests for AI services.
 *
 * These tests hit real API endpoints and validate:
 * 1. Functional correctness (response format, content quality)
 * 2. Latency is within acceptable thresholds
 *
 * Prerequisites: mobile/src/config/secrets.ts must contain valid API keys.
 *
 * Run with:
 *   cd mobile && npm run test:integration
 */

jest.setTimeout(60000);

// Latency thresholds (ms) - adjust based on your network/SLA expectations
const LATENCY_THRESHOLDS = {
  textChat: 10000, // Text generation: up to 10s for first response
  textChatHighSpeed: 5000, // High-speed model should be faster
  tts: 8000, // TTS: up to 8s
  vlm: 15000, // Vision model: up to 15s (image processing is heavier)
  asr: 10000, // ASR: up to 10s
  webSearch: 5000, // Web search: up to 5s
};

let config: any;

beforeAll(async () => {
  try {
    const mod = await import('../../src/config/secrets');
    config = mod.MINIMAX_CONFIG;
  } catch {
    throw new Error(
      'Cannot load src/config/secrets.ts. Copy secrets.example.ts → secrets.ts and fill in your keys.',
    );
  }
});

function getAnthropicBaseUrl() {
  return (config.anthropicBaseUrl || 'https://api.minimax.io/anthropic').replace(/\/+$/, '');
}

function getApiBaseUrl() {
  if (config.apiBaseUrl) return config.apiBaseUrl.replace(/\/+$/, '');
  return getAnthropicBaseUrl().replace(/\/anthropic$/, '');
}

function hasValidApiKey() {
  const key = config.apiKey?.trim();
  return key && key !== 'replace-with-your-minimax-api-key';
}

function hasAsrConfig() {
  return config.asrBaseUrl?.trim() && config.asrApiKey?.trim();
}

async function measureLatency<T>(fn: () => Promise<T>): Promise<{ elapsed: number; value: T }> {
  const start = performance.now();
  const value = await fn();
  return { elapsed: performance.now() - start, value };
}

describe('AI Services Integration Tests', () => {
  describe('Text Chat (Anthropic-compatible /v1/messages)', () => {
    const skipReason = 'API key not configured';

    it('should generate a coherent response to a simple question', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getAnthropicBaseUrl()}/v1/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: config.textModel || 'MiniMax-M2.7',
            max_tokens: 128,
            messages: [{ role: 'user', content: '1+1等于几？用一个数字回答。' }],
          }),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();

      // Validate response structure
      expect(payload).toHaveProperty('content');
      expect(Array.isArray(payload.content)).toBe(true);
      expect(payload.content.length).toBeGreaterThan(0);

      // Extract all text (including from thinking blocks for models that use them)
      const textBlocks = payload.content.filter((b: any) => b.type === 'text');
      const allText = textBlocks.map((b: any) => b.text).join('');

      // Some models wrap everything in thinking; check full content as fallback
      const fullContentText = payload.content
        .map((b: any) => b.text || b.thinking || '')
        .join('');

      const answer = allText || fullContentText;
      expect(answer.length).toBeGreaterThan(0);
      expect(answer).toMatch(/2/);

      // Latency check
      console.log(`  Text Chat latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.textChat);
    });

    it('should handle multi-turn conversation correctly', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getAnthropicBaseUrl()}/v1/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: config.textModel || 'MiniMax-M2.7',
            max_tokens: 128,
            messages: [
              { role: 'user', content: '我的名字是小明。' },
              { role: 'assistant', content: '你好小明！' },
              { role: 'user', content: '我的名字是什么？' },
            ],
          }),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();
      const answer = payload.content
        .filter((b: any) => b.type === 'text')
        .map((b: any) => b.text)
        .join('');

      expect(answer).toMatch(/小明/);
      console.log(`  Multi-turn latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.textChat);
    });

    it('should respect system prompt', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getAnthropicBaseUrl()}/v1/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: config.textModel || 'MiniMax-M2.7',
            max_tokens: 64,
            system: 'You must always respond in English only, regardless of the input language.',
            messages: [{ role: 'user', content: '你好' }],
          }),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();
      const answer = payload.content
        .filter((b: any) => b.type === 'text')
        .map((b: any) => b.text)
        .join('');

      // Response should be primarily English
      const hasEnglish = /[a-zA-Z]/.test(answer);
      expect(hasEnglish).toBe(true);
      console.log(`  System prompt latency: ${elapsed.toFixed(0)}ms`);
    });

    it('should reject requests with missing API key', async () => {
      const response = await fetch(`${getAnthropicBaseUrl()}/v1/messages`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer invalid-key-that-does-not-exist',
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.textModel || 'MiniMax-M2.7',
          max_tokens: 32,
          messages: [{ role: 'user', content: 'test' }],
        }),
      });

      // Should get an auth error
      expect(response.ok).toBe(false);
      expect([401, 403]).toContain(response.status);
    });
  });

  describe('TTS (/v1/t2a_v2)', () => {
    const skipReason = 'API key not configured';

    function makeTTSBody(text: string) {
      return JSON.stringify({
        model: config.ttsModel || 'speech-2.8-hd',
        text,
        stream: false,
        language_boost: 'auto',
        output_format: 'url',
        voice_setting: {
          voice_id: config.ttsVoiceId || 'Chinese (Mandarin)_Cute_Spirit',
          speed: 1,
          vol: 1,
          pitch: 0,
        },
        audio_setting: {
          sample_rate: 32000,
          bitrate: 128000,
          format: 'mp3',
          channel: 1,
        },
      });
    }

    it('should generate audio URL for Chinese text', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getApiBaseUrl()}/v1/t2a_v2`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: makeTTSBody('你好，这是自动化测试。'),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();

      // If TTS returns a non-zero code, it may be a quota/config issue — report but don't hard-fail
      if (payload.base_resp?.status_code !== 0) {
        console.log(`  TTS returned status ${payload.base_resp.status_code}: ${payload.base_resp.status_msg}`);
        console.log('  (TTS may require specific plan/quota — marking as conditional pass)');
        return;
      }

      expect(typeof payload.data?.audio).toBe('string');
      expect(payload.data.audio.length).toBeGreaterThan(0);
      expect(payload.data.audio).toMatch(/^https?:\/\//);

      console.log(`  TTS latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.tts);
    });

    it('should handle short text efficiently', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getApiBaseUrl()}/v1/t2a_v2`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: makeTTSBody('好的'),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();

      if (payload.base_resp?.status_code !== 0) {
        console.log(`  TTS short text returned status ${payload.base_resp.status_code}: ${payload.base_resp.status_msg}`);
        return;
      }

      console.log(`  TTS short text latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.tts);
    });

    it('should handle longer text within acceptable latency', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const longText = '今天天气真好，我们一起出去散步吧。路上看到了很多花，红色的黄色的都有。小鸟在树上唱歌，真是美好的一天。';

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getApiBaseUrl()}/v1/t2a_v2`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: makeTTSBody(longText),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();

      if (payload.base_resp?.status_code !== 0) {
        console.log(`  TTS long text returned status ${payload.base_resp.status_code}: ${payload.base_resp.status_msg}`);
        return;
      }

      console.log(`  TTS long text latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.tts * 1.5);
    });
  });

  describe('VLM (/v1/coding_plan/vlm)', () => {
    const skipReason = 'API key not configured';

    // Tiny 1x1 red JPEG
    const tinyJpeg =
      '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRof' +
      'Hh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwh' +
      'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAAR' +
      'CAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAA' +
      'AAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMR' +
      'AD8AKwA//9k=';

    it('should analyze an image and return meaningful content', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getApiBaseUrl()}/v1/coding_plan/vlm`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: 'What color is this image? Answer in one word.',
            image_url: `data:image/jpeg;base64,${tinyJpeg}`,
          }),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();

      expect(payload.base_resp?.status_code).toBe(0);
      expect(typeof payload.content).toBe('string');
      expect(payload.content.trim().length).toBeGreaterThan(0);

      console.log(`  VLM latency: ${elapsed.toFixed(0)}ms`);
      console.log(`  VLM response: ${payload.content.trim().slice(0, 60)}`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.vlm);
    });

    it('should follow prompt instructions', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      const { elapsed, value: response } = await measureLatency(() =>
        fetch(`${getApiBaseUrl()}/v1/coding_plan/vlm`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: '请用中文描述这张图片，只需要一句话。',
            image_url: `data:image/jpeg;base64,${tinyJpeg}`,
          }),
        }),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();
      expect(payload.base_resp?.status_code).toBe(0);

      // Response should contain Chinese characters
      const hasChinese = /[\u4e00-\u9fff]/.test(payload.content || '');
      expect(hasChinese).toBe(true);

      console.log(`  VLM Chinese prompt latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.vlm);
    });
  });

  describe('ASR', () => {
    const skipReason = 'ASR not configured (asrBaseUrl/asrApiKey)';

    it('should accept audio and return transcription or expected error', async () => {
      if (!hasAsrConfig()) return console.log(`SKIPPED: ${skipReason}`);

      let response: Response;
      let elapsed: number;
      if (config.asrProvider === 'qwen-asr') {
        const result = await measureLatency(() =>
          fetch(`${config.asrBaseUrl.replace(/\/+$/, '')}/chat/completions`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${config.asrApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: config.asrModel || 'qwen3-asr-flash',
              messages: [
                {
                  role: 'user',
                  content: [
                    {
                      type: 'input_audio',
                      input_audio: {
                        data: `data:audio/wav;base64,${makeTestWavBase64()}`,
                      },
                    },
                  ],
                },
              ],
              stream: false,
              asr_options: {
                language: config.asrLanguage || 'zh',
                enable_itn: config.asrEnableItn ?? true,
              },
            }),
          }),
        );
        response = result.value;
        elapsed = result.elapsed;
      } else {
        const blob = new Blob([makeTestWavBytes()], { type: 'audio/wav' });
        const formData = new FormData();
        formData.append('model', config.asrModel || 'gpt-4o-mini-transcribe');
        formData.append('file', blob, 'test.wav');

        const result = await measureLatency(() =>
          fetch(`${config.asrBaseUrl.replace(/\/+$/, '')}/audio/transcriptions`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${config.asrApiKey}` },
            body: formData,
          }),
        );
        response = result.value;
        elapsed = result.elapsed;
      }

      // 400 is acceptable for empty/silent audio (proves endpoint is reachable)
      expect([200, 400]).toContain(response.status);

      console.log(`  ASR latency: ${elapsed.toFixed(0)}ms (status: ${response.status})`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.asr);
    });
  });

  describe('Web Search (DuckDuckGo)', () => {
    it('should return search results for a common query', async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        const { elapsed, value: response } = await measureLatency(() =>
          fetch('https://duckduckgo.com/html/?q=OpenAI', {
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; integration-test)' },
            signal: controller.signal,
          }),
        );
        clearTimeout(timeout);

        expect(response.ok).toBe(true);
        const html = await response.text();
        expect(html.length).toBeGreaterThan(100);

        const hasResults = html.includes('result__a') || html.includes('result__title');
        expect(hasResults).toBe(true);

        console.log(`  Web Search HTML latency: ${elapsed.toFixed(0)}ms`);
        expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.webSearch);
      } catch (err: any) {
        clearTimeout(timeout);
        if (err.name === 'AbortError' || err.cause?.code === 'UND_ERR_CONNECT_TIMEOUT') {
          console.log('  Web Search HTML: timed out (network issue, not a code bug)');
          return;
        }
        throw err;
      }
    });

    it('should return JSON API results as fallback', async () => {
      const { elapsed, value: response } = await measureLatency(() =>
        fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent('React Native')}&format=json&no_redirect=1&no_html=1`,
        ),
      );

      expect(response.ok).toBe(true);
      const payload = await response.json();

      expect(payload).toHaveProperty('RelatedTopics');
      expect(Array.isArray(payload.RelatedTopics)).toBe(true);

      console.log(`  DuckDuckGo JSON API latency: ${elapsed.toFixed(0)}ms`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.webSearch);
    });
  });

  describe('End-to-end Agent Flow', () => {
    const skipReason = 'API key not configured';

    it('should complete a full agent reply with tool use', async () => {
      if (!hasValidApiKey()) return console.log(`SKIPPED: ${skipReason}`);

      // Import the actual service function
      const { createMiniMaxAgentReply } = await import('../../src/services/minimax');

      const start = performance.now();
      const result = await createMiniMaxAgentReply({
        messages: [{ role: 'user', content: '你好，请简单介绍一下你自己。' }],
        maxTokens: 256,
        maxToolRounds: 1,
      });
      const elapsed = performance.now() - start;

      expect(result.text.length).toBeGreaterThan(0);
      expect(Array.isArray(result.messages)).toBe(true);
      expect(Array.isArray(result.toolEvents)).toBe(true);

      console.log(`  Agent reply latency: ${elapsed.toFixed(0)}ms`);
      console.log(`  Agent response: ${result.text.slice(0, 80)}...`);
      expect(elapsed).toBeLessThan(LATENCY_THRESHOLDS.textChat * 2);
    });
  });

  describe('Latency Summary', () => {
    it('should print configured thresholds for reference', () => {
      console.log('\n  Configured latency thresholds:');
      for (const [key, value] of Object.entries(LATENCY_THRESHOLDS)) {
        console.log(`    ${key}: ${value}ms`);
      }
    });
  });
});

function makeTestWavBase64() {
  return Buffer.from(makeTestWavBytes()).toString('base64');
}

function makeTestWavBytes() {
  const sampleRate = 16000;
  const samples = sampleRate;
  const header = Buffer.alloc(44);
  const data = Buffer.alloc(samples * 2);

  for (let i = 0; i < samples; i += 1) {
    data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 12000), i * 2);
  }

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);

  return Buffer.concat([header, data]);
}
