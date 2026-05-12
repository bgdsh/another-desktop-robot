/**
 * Unit tests for ASR (speech transcription) service.
 */

const mockFetch = jest.fn();
global.fetch = mockFetch as any;

const mockReadAsStringAsync = jest.fn();
const mockConfig = {
  asrProvider: 'openai-transcriptions',
  asrBaseUrl: 'https://api.openai-compatible.com/v1',
  asrApiKey: 'test-asr-key',
  asrModel: 'gpt-4o-mini-transcribe',
  asrLanguage: 'zh',
  asrEnableItn: true,
};

jest.mock('../../config/secrets', () => ({
  MINIMAX_CONFIG: mockConfig,
}));

jest.mock('expo-file-system/legacy', () => ({
  EncodingType: {
    Base64: 'base64',
  },
  readAsStringAsync: mockReadAsStringAsync,
}));

import { transcribeAudioUri } from '../asr';

beforeEach(() => {
  mockFetch.mockReset();
  mockReadAsStringAsync.mockReset();
  Object.assign(mockConfig, {
    asrProvider: 'openai-transcriptions',
    asrBaseUrl: 'https://api.openai-compatible.com/v1',
    asrApiKey: 'test-asr-key',
    asrModel: 'gpt-4o-mini-transcribe',
    asrLanguage: 'zh',
    asrEnableItn: true,
  });
});

describe('transcribeAudioUri', () => {
  it('should return transcribed text on success', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: '你好世界' }),
    });

    const result = await transcribeAudioUri('file:///tmp/audio.m4a');

    expect(result).toBe('你好世界');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.openai-compatible.com/v1/audio/transcriptions');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer test-asr-key');
    expect(options.body).toBeInstanceOf(FormData);
  });

  it('should trim whitespace from result', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ text: '  hello world  ' }),
    });

    const result = await transcribeAudioUri('file:///tmp/audio.m4a');
    expect(result).toBe('hello world');
  });

  it('should handle plain text response (non-JSON)', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => 'plain text transcription',
    });

    const result = await transcribeAudioUri('file:///tmp/audio.m4a');
    expect(result).toBe('plain text transcription');
  });

  it('should throw on HTTP error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error',
    });

    await expect(transcribeAudioUri('file:///tmp/audio.m4a')).rejects.toThrow(
      /ASR request failed: HTTP 500/,
    );
  });

  it('should throw when ASR is not configured', async () => {
    mockConfig.asrBaseUrl = '';
    mockConfig.asrApiKey = '';

    await expect(transcribeAudioUri('file:///tmp/audio.m4a')).rejects.toThrow(
      /ASR is not configured/,
    );
  });

  it('should call Qwen-ASR through chat completions', async () => {
    Object.assign(mockConfig, {
      asrProvider: 'qwen-asr',
      asrBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      asrApiKey: 'test-dashscope-key',
      asrModel: 'qwen3-asr-flash',
      asrLanguage: 'zh',
      asrEnableItn: true,
    });
    mockReadAsStringAsync.mockResolvedValueOnce('ZmFrZS1hdWRpbw==');
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          choices: [{ message: { content: '  你好，机器人。 ' } }],
        }),
    });

    const result = await transcribeAudioUri('file:///tmp/audio.m4a');

    expect(result).toBe('你好，机器人。');
    expect(mockReadAsStringAsync).toHaveBeenCalledWith('file:///tmp/audio.m4a', {
      encoding: 'base64',
    });

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer test-dashscope-key');
    expect(options.headers['Content-Type']).toBe('application/json');

    const body = JSON.parse(options.body);
    expect(body.model).toBe('qwen3-asr-flash');
    expect(body.stream).toBe(false);
    expect(body.asr_options).toEqual({ language: 'zh', enable_itn: true });
    expect(body.messages[0].content[0].type).toBe('input_audio');
    expect(body.messages[0].content[0].input_audio.data).toBe('data:audio/m4a;base64,ZmFrZS1hdWRpbw==');
  });

  it('should throw when Qwen-ASR is not configured', async () => {
    Object.assign(mockConfig, {
      asrProvider: 'qwen-asr',
      asrBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      asrApiKey: 'replace-with-your-dashscope-api-key',
      asrModel: 'qwen3-asr-flash',
    });

    await expect(transcribeAudioUri('file:///tmp/audio.m4a')).rejects.toThrow(
      /Qwen-ASR is not configured/,
    );
    expect(mockReadAsStringAsync).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
