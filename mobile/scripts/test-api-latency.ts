/**
 * AI API latency test script.
 *
 * Usage:
 *   cd mobile
 *   npx tsx scripts/test-api-latency.ts
 *
 * Requires a valid mobile/src/config/secrets.ts with real API keys.
 */

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function colored(color: keyof typeof COLORS, text: string) {
  return `${COLORS[color]}${text}${COLORS.reset}`;
}

function formatMs(ms: number) {
  if (ms < 1000) return colored(ms < 500 ? 'green' : 'yellow', `${ms.toFixed(0)}ms`);
  return colored(ms < 3000 ? 'yellow' : 'red', `${(ms / 1000).toFixed(2)}s`);
}

type TestResult = {
  name: string;
  latency: number;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
};

async function measure<T>(fn: () => Promise<T>): Promise<{ elapsed: number; value: T }> {
  const start = performance.now();
  const value = await fn();
  return { elapsed: performance.now() - start, value };
}

// ---------------------------------------------------------------------------
// Config loading
// ---------------------------------------------------------------------------

async function loadConfig() {
  try {
    const mod = await import('../src/config/secrets');
    return mod.MINIMAX_CONFIG;
  } catch {
    console.error(colored('red', 'Failed to load src/config/secrets.ts.'));
    console.error('Copy secrets.example.ts → secrets.ts and fill in your keys.');
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// Individual tests
// ---------------------------------------------------------------------------

async function testTextChat(config: any): Promise<TestResult> {
  const name = 'Text Chat (/v1/messages)';
  const baseUrl = (config.anthropicBaseUrl || 'https://api.minimax.io/anthropic').replace(/\/+$/, '');
  const apiKey = config.apiKey?.trim();

  if (!apiKey || apiKey === 'replace-with-your-minimax-api-key') {
    return { name, latency: 0, status: 'skipped', detail: 'API key not configured' };
  }

  const { elapsed, value: response } = await measure(() =>
    fetch(`${baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.textModel || 'MiniMax-M2.7',
        max_tokens: 64,
        messages: [{ role: 'user', content: 'Say "hello" in one word.' }],
      }),
    }),
  );

  const text = await response.text();
  if (!response.ok) {
    return { name, latency: elapsed, status: 'error', detail: `HTTP ${response.status}: ${text.slice(0, 120)}` };
  }

  const payload = JSON.parse(text);
  const reply =
    payload.content
      ?.filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('') || '';
  return { name, latency: elapsed, status: 'ok', detail: reply.trim().slice(0, 80) };
}

async function testTTS(config: any): Promise<TestResult> {
  const name = 'TTS (/v1/t2a_v2)';
  const baseUrl = (config.apiBaseUrl || 'https://api.minimax.io').replace(/\/+$/, '');
  const apiKey = config.apiKey?.trim();

  if (!apiKey || apiKey === 'replace-with-your-minimax-api-key') {
    return { name, latency: 0, status: 'skipped', detail: 'API key not configured' };
  }

  const { elapsed, value: response } = await measure(() =>
    fetch(`${baseUrl}/v1/t2a_v2`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: config.ttsModel || 'speech-2.8-hd',
        text: '你好，这是一个延迟测试。',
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
      }),
    }),
  );

  const text = await response.text();
  if (!response.ok) {
    return { name, latency: elapsed, status: 'error', detail: `HTTP ${response.status}: ${text.slice(0, 120)}` };
  }

  const payload = JSON.parse(text);
  if (payload.base_resp?.status_code !== 0) {
    return { name, latency: elapsed, status: 'error', detail: payload.base_resp?.status_msg || 'Unknown error' };
  }

  const audioUrl = payload.data?.audio;
  return { name, latency: elapsed, status: 'ok', detail: audioUrl ? `Audio URL received (${audioUrl.length} chars)` : 'No audio URL' };
}

async function testVLM(config: any): Promise<TestResult> {
  const name = 'VLM (/v1/coding_plan/vlm)';
  const baseUrl = (config.apiBaseUrl || 'https://api.minimax.io').replace(/\/+$/, '');
  const apiKey = config.apiKey?.trim();

  if (!apiKey || apiKey === 'replace-with-your-minimax-api-key') {
    return { name, latency: 0, status: 'skipped', detail: 'API key not configured' };
  }

  // Tiny 1x1 red JPEG as test payload
  const tinyJpeg =
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRof' +
    'Hh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwh' +
    'MjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAAR' +
    'CAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAA' +
    'AAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMR' +
    'AD8AKwA//9k=';

  const { elapsed, value: response } = await measure(() =>
    fetch(`${baseUrl}/v1/coding_plan/vlm`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt: 'Describe this image in 10 words or fewer.',
        image_url: `data:image/jpeg;base64,${tinyJpeg}`,
      }),
    }),
  );

  const text = await response.text();
  if (!response.ok) {
    return { name, latency: elapsed, status: 'error', detail: `HTTP ${response.status}: ${text.slice(0, 120)}` };
  }

  const payload = JSON.parse(text);
  if (payload.base_resp?.status_code !== 0) {
    return { name, latency: elapsed, status: 'error', detail: payload.base_resp?.status_msg || 'Unknown error' };
  }

  return { name, latency: elapsed, status: 'ok', detail: (payload.content || '').trim().slice(0, 80) };
}

async function testASR(config: any): Promise<TestResult> {
  const name = config.asrProvider === 'qwen-asr' ? 'Qwen-ASR (/chat/completions)' : 'ASR (/audio/transcriptions)';
  const baseUrl = config.asrBaseUrl?.trim();
  const apiKey = config.asrApiKey?.trim();

  if (!baseUrl || !apiKey) {
    return { name, latency: 0, status: 'skipped', detail: 'ASR not configured (asrBaseUrl / asrApiKey)' };
  }

  let elapsed: number;
  let response: Response;
  if (config.asrProvider === 'qwen-asr') {
    const result = await measure(() =>
      fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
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
    elapsed = result.elapsed;
    response = result.value;
  } else {
    const blob = new Blob([makeTestWavBytes()], { type: 'audio/wav' });
    const formData = new FormData();
    formData.append('model', config.asrModel || 'gpt-4o-mini-transcribe');
    formData.append('file', blob, 'test.wav');

    const result = await measure(() =>
      fetch(`${baseUrl.replace(/\/+$/, '')}/audio/transcriptions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}` },
        body: formData,
      }),
    );
    elapsed = result.elapsed;
    response = result.value;
  }

  const text = await response.text();
  if (!response.ok) {
    const isExpectedEmptyError = response.status === 400;
    if (isExpectedEmptyError) {
      return { name, latency: elapsed, status: 'ok', detail: `Reachable (400 on empty audio is expected): ${text.slice(0, 80)}` };
    }
    return { name, latency: elapsed, status: 'error', detail: `HTTP ${response.status}: ${text.slice(0, 120)}` };
  }

  try {
    const payload = JSON.parse(text);
    const transcript = config.asrProvider === 'qwen-asr' ? payload?.choices?.[0]?.message?.content : payload.text;
    return { name, latency: elapsed, status: 'ok', detail: `Transcription: "${transcript || ''}"` };
  } catch {
    return { name, latency: elapsed, status: 'ok', detail: text.trim().slice(0, 80) };
  }
}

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

async function testWebSearch(): Promise<TestResult> {
  const name = 'Web Search (DuckDuckGo)';

  const { elapsed, value: response } = await measure(() =>
    fetch('https://duckduckgo.com/html/?q=test', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; latency-test)' },
    }),
  );

  if (!response.ok) {
    return { name, latency: elapsed, status: 'error', detail: `HTTP ${response.status}` };
  }

  return { name, latency: elapsed, status: 'ok', detail: `HTML response ${((await response.text()).length / 1024).toFixed(1)}KB` };
}

// ---------------------------------------------------------------------------
// DNS / TCP connectivity pre-check
// ---------------------------------------------------------------------------

async function testConnectivity(url: string, label: string): Promise<TestResult> {
  const name = `Connectivity: ${label}`;
  try {
    const { elapsed, value: response } = await measure(() =>
      fetch(url, { method: 'HEAD' }).catch(() => fetch(url, { method: 'GET' })),
    );
    return { name, latency: elapsed, status: 'ok', detail: `HTTP ${response.status}` };
  } catch (err: any) {
    return { name, latency: 0, status: 'error', detail: err.message?.slice(0, 120) || 'Unknown error' };
  }
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

function printResult(r: TestResult) {
  const icon = r.status === 'ok' ? colored('green', '✔') : r.status === 'error' ? colored('red', '✘') : colored('dim', '⊘');
  const latency = r.status === 'skipped' ? colored('dim', '  ---  ') : formatMs(r.latency).padStart(16);
  console.log(`  ${icon} ${latency}  ${colored('bold', r.name)}`);
  if (r.detail) console.log(`               ${colored('dim', r.detail)}`);
}

async function main() {
  const config = await loadConfig();

  console.log();
  console.log(colored('bold', '  AI API Latency Test'));
  console.log(colored('dim', '  ══════════════════════════════════════════════'));
  console.log();

  // Phase 1: Connectivity
  console.log(colored('cyan', '  ▸ Phase 1: Connectivity'));
  const baseUrl = (config.apiBaseUrl || 'https://api.minimax.io').replace(/\/+$/, '');
  const connTargets: [string, string][] = [[baseUrl, 'MiniMax API']];
  if (config.asrBaseUrl?.trim()) connTargets.push([config.asrBaseUrl.trim(), 'ASR Endpoint']);
  connTargets.push(['https://duckduckgo.com', 'DuckDuckGo']);

  const connResults: TestResult[] = [];
  for (const [url, label] of connTargets) {
    const r = await testConnectivity(url, label);
    connResults.push(r);
    printResult(r);
  }
  console.log();

  // Phase 2: API latency
  console.log(colored('cyan', '  ▸ Phase 2: API Latency'));
  const apiTests = [
    () => testTextChat(config),
    () => testTTS(config),
    () => testVLM(config),
    () => testASR(config),
    () => testWebSearch(),
  ];

  const apiResults: TestResult[] = [];
  for (const test of apiTests) {
    try {
      const r = await test();
      apiResults.push(r);
      printResult(r);
    } catch (err: any) {
      const r: TestResult = { name: 'Unknown', latency: 0, status: 'error', detail: err.message?.slice(0, 120) };
      apiResults.push(r);
      printResult(r);
    }
  }
  console.log();

  // Summary
  const allResults = [...connResults, ...apiResults];
  const ok = allResults.filter(r => r.status === 'ok');
  const errors = allResults.filter(r => r.status === 'error');
  const skipped = allResults.filter(r => r.status === 'skipped');

  console.log(colored('bold', '  Summary'));
  console.log(colored('dim', '  ──────────────────────────────────────────────'));
  console.log(`  ${colored('green', `${ok.length} passed`)}  ${colored('red', `${errors.length} failed`)}  ${colored('dim', `${skipped.length} skipped`)}`);

  if (ok.length > 0) {
    const latencies = ok.map(r => r.latency);
    const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const max = Math.max(...latencies);
    const min = Math.min(...latencies);
    console.log(`  Latency  min ${formatMs(min)}  avg ${formatMs(avg)}  max ${formatMs(max)}`);
  }

  if (errors.length > 0) {
    console.log();
    console.log(colored('red', '  Failed tests:'));
    for (const r of errors) {
      console.log(`    • ${r.name}: ${r.detail}`);
    }
  }

  console.log();
  process.exit(errors.length > 0 ? 1 : 0);
}

main().catch(err => {
  console.error(colored('red', `Fatal: ${err.message}`));
  process.exit(1);
});
