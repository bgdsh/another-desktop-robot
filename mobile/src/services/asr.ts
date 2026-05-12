import * as FileSystem from 'expo-file-system/legacy';

import { MINIMAX_CONFIG } from '../config/secrets';
import { createAiRequestError, logAiError, toResponsePreview } from './aiDebug';

const DEFAULT_OPENAI_TRANSCRIBE_MODEL = 'gpt-4o-mini-transcribe';
const DEFAULT_QWEN_ASR_MODEL = 'qwen3-asr-flash';

export async function transcribeAudioUri(uri: string) {
  if (MINIMAX_CONFIG.asrProvider === 'qwen-asr') {
    return transcribeWithQwenAsr(uri);
  }

  return transcribeWithOpenAiCompatibleApi(uri);
}

async function transcribeWithOpenAiCompatibleApi(uri: string) {
  const baseUrl = MINIMAX_CONFIG.asrBaseUrl?.trim();
  const apiKey = MINIMAX_CONFIG.asrApiKey?.trim();

  if (!baseUrl || !isConfiguredApiKey(apiKey)) {
    throw new Error('ASR is not configured. Set asrBaseUrl and asrApiKey in mobile/src/config/secrets.ts.');
  }

  const formData = new FormData();
  formData.append('model', MINIMAX_CONFIG.asrModel || DEFAULT_OPENAI_TRANSCRIBE_MODEL);
  formData.append('file', {
    uri,
    name: 'speech.m4a',
    type: 'audio/m4a',
  } as unknown as Blob);

  const url = `${baseUrl.replace(/\/+$/, '')}/audio/transcriptions`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
    });
  } catch (error) {
    const wrapped = createAiRequestError('ASR request failed', 'Network request failed before receiving a response.', {
      url,
      audioUri: uri,
      model: MINIMAX_CONFIG.asrModel || DEFAULT_OPENAI_TRANSCRIBE_MODEL,
    }, error);
    logAiError('ASR request failed', wrapped);
    throw wrapped;
  }

  const text = await response.text();
  if (!response.ok) {
    const error = createAiRequestError('ASR request failed', `HTTP ${response.status} ${toResponsePreview(text)}`, {
      url,
      httpStatus: response.status,
      responsePreview: toResponsePreview(text),
    });
    logAiError('ASR request failed', error);
    throw error;
  }

  try {
    const payload = JSON.parse(text);
    return String(payload.text || '').trim();
  } catch {
    return text.trim();
  }
}

async function transcribeWithQwenAsr(uri: string) {
  const baseUrl = MINIMAX_CONFIG.asrBaseUrl?.trim();
  const apiKey = MINIMAX_CONFIG.asrApiKey?.trim();
  const model = MINIMAX_CONFIG.asrModel || DEFAULT_QWEN_ASR_MODEL;

  if (!baseUrl || !isConfiguredApiKey(apiKey)) {
    throw new Error('Qwen-ASR is not configured. Set asrBaseUrl and asrApiKey in mobile/src/config/secrets.ts.');
  }

  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  let audioBase64: string;
  try {
    audioBase64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch (error) {
    const wrapped = createAiRequestError('Qwen-ASR request failed', 'Could not read recorded audio file.', {
      audioUri: uri,
      model,
    }, error);
    logAiError('Qwen-ASR request failed', wrapped);
    throw wrapped;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'input_audio',
                input_audio: {
                  data: `data:${getAudioMimeType(uri)};base64,${audioBase64}`,
                },
              },
            ],
          },
        ],
        stream: false,
        asr_options: {
          language: MINIMAX_CONFIG.asrLanguage || 'zh',
          enable_itn: MINIMAX_CONFIG.asrEnableItn ?? true,
        },
      }),
    });
  } catch (error) {
    const wrapped = createAiRequestError('Qwen-ASR request failed', 'Network request failed before receiving a response.', {
      url,
      audioUri: uri,
      model,
    }, error);
    logAiError('Qwen-ASR request failed', wrapped);
    throw wrapped;
  }

  const text = await response.text();
  if (!response.ok) {
    const error = createAiRequestError('Qwen-ASR request failed', `HTTP ${response.status} ${toResponsePreview(text)}`, {
      url,
      httpStatus: response.status,
      responsePreview: toResponsePreview(text),
    });
    logAiError('Qwen-ASR request failed', error);
    throw error;
  }

  let payload: any;
  try {
    payload = JSON.parse(text);
  } catch (error) {
    const wrapped = createAiRequestError('Qwen-ASR request failed', 'Response was not valid JSON.', {
      url,
      responsePreview: toResponsePreview(text),
    }, error);
    logAiError('Qwen-ASR request failed', wrapped);
    throw wrapped;
  }

  return extractQwenAsrText(payload).trim();
}

function extractQwenAsrText(payload: any) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map(item => {
        if (typeof item === 'string') return item;
        if (typeof item?.text === 'string') return item.text;
        return '';
      })
      .join('');
  }
  throw createAiRequestError('Qwen-ASR request failed', 'Response did not include transcript content.', {
    response: payload,
  });
}

function getAudioMimeType(uri: string) {
  const normalized = uri.toLowerCase().split('?')[0];
  if (normalized.endsWith('.wav')) return 'audio/wav';
  if (normalized.endsWith('.mp3')) return 'audio/mpeg';
  if (normalized.endsWith('.webm')) return 'audio/webm';
  if (normalized.endsWith('.ogg')) return 'audio/ogg';
  if (normalized.endsWith('.flac')) return 'audio/flac';
  if (normalized.endsWith('.m4a')) return 'audio/m4a';
  return 'audio/m4a';
}

function isConfiguredApiKey(apiKey: string | undefined) {
  return Boolean(apiKey && apiKey.trim() && !apiKey.includes('replace-with'));
}
