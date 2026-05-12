import { MINIMAX_CONFIG } from '../config/secrets';
import { createAiRequestError, logAiError, toResponsePreview } from './aiDebug';
import { webSearch } from './webSearch';

export const MINIMAX_MODELS = [
  'MiniMax-M2.7',
  'MiniMax-M2.7-highspeed',
  'MiniMax-M2.5',
  'MiniMax-M2.5-highspeed',
  'MiniMax-M2.1',
  'MiniMax-M2.1-highspeed',
  'MiniMax-M2',
] as const;

export type MiniMaxModel = (typeof MINIMAX_MODELS)[number];

export const MINIMAX_DEFAULTS: {
  anthropicBaseUrl: string;
  apiBaseUrl: string;
  textModel: MiniMaxModel;
  maxTokens: number;
} = {
  anthropicBaseUrl: 'https://api.minimax.io/anthropic',
  apiBaseUrl: 'https://api.minimax.io',
  textModel: 'MiniMax-M2.7',
  maxTokens: 1024,
};

export type MiniMaxTextBlock = {
  type: 'text';
  text: string;
};

export type MiniMaxToolUseBlock = {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
};

type MiniMaxThinkingBlock = {
  type: 'thinking';
  thinking?: string;
  signature?: string;
};

type MiniMaxToolResultBlock = {
  type: 'tool_result';
  tool_use_id: string;
  content: string;
};

type MiniMaxContentBlock =
  | MiniMaxTextBlock
  | MiniMaxToolUseBlock
  | MiniMaxThinkingBlock
  | MiniMaxToolResultBlock;

export type MiniMaxMessage = {
  role: 'user' | 'assistant';
  content: string | MiniMaxContentBlock[];
};

export type AgentToolEvent = {
  name: string;
  input: Record<string, unknown>;
  output: string;
};

export type MiniMaxAgentResult = {
  text: string;
  messages: MiniMaxMessage[];
  toolEvents: AgentToolEvent[];
};

type CreateMiniMaxAgentReplyOptions = {
  messages: MiniMaxMessage[];
  model?: MiniMaxModel;
  system?: string;
  maxTokens?: number;
  maxToolRounds?: number;
};

const WEB_SEARCH_TOOL = {
  name: 'web_search',
  description: 'Search the web for current facts, news, prices, schedules, or other information that may have changed recently.',
  input_schema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'The search query.',
      },
    },
    required: ['query'],
  },
};

export async function createMiniMaxAgentReply({
  messages,
  model = MINIMAX_CONFIG.textModel,
  system,
  maxTokens = MINIMAX_DEFAULTS.maxTokens,
  maxToolRounds = 3,
}: CreateMiniMaxAgentReplyOptions): Promise<MiniMaxAgentResult> {
  let workingMessages = messages;
  const toolEvents: AgentToolEvent[] = [];

  for (let round = 0; round <= maxToolRounds; round += 1) {
    const payload = await createMessage({
      model,
      messages: workingMessages,
      system,
      maxTokens,
      tools: [WEB_SEARCH_TOOL],
    });

    const content = normalizeContent(payload.content);
    const toolUses = content.filter(isToolUseBlock);
    const text = content
      .filter(isTextBlock)
      .map(block => block.text)
      .join('')
      .trim();

    if (toolUses.length === 0 || round === maxToolRounds) {
      return {
        text,
        messages: [...workingMessages, { role: 'assistant', content }],
        toolEvents,
      };
    }

    const toolResults: MiniMaxToolResultBlock[] = [];
    for (const toolUse of toolUses) {
      const output = await runTool(toolUse);
      toolEvents.push({ name: toolUse.name, input: toolUse.input, output });
      toolResults.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: output,
      });
    }

    workingMessages = [
      ...workingMessages,
      { role: 'assistant', content },
      { role: 'user', content: toolResults },
    ];
  }

  return {
    text: '',
    messages: workingMessages,
    toolEvents,
  };
}

export async function createMiniMaxReply(options: CreateMiniMaxAgentReplyOptions) {
  const result = await createMiniMaxAgentReply(options);
  return result.text;
}

export async function createMiniMaxSpeech(text: string) {
  const token = getMiniMaxApiKey();
  const url = `${getApiBaseUrl()}/v1/t2a_v2`;
  const response = await fetchAi(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MINIMAX_CONFIG.ttsModel || 'speech-2.8-hd',
      text,
      stream: false,
      language_boost: 'auto',
      output_format: 'url',
      voice_setting: {
        voice_id: MINIMAX_CONFIG.ttsVoiceId || 'Chinese (Mandarin)_Cute_Spirit',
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
  }, 'MiniMax TTS request failed');

  const payload = await readJsonResponse(response, 'MiniMax TTS request failed', url);
  const statusCode = payload.base_resp?.status_code;
  if (statusCode !== 0) {
    throw createAiRequestError('MiniMax TTS request failed', payload.base_resp?.status_msg || `MiniMax TTS failed with status ${statusCode}`, {
      url,
      statusCode,
      response: payload,
    });
  }

  const audio = payload.data?.audio;
  if (typeof audio !== 'string' || !audio) {
    throw createAiRequestError('MiniMax TTS request failed', 'MiniMax TTS response did not include audio.', {
      url,
      response: payload,
    });
  }

  return audio;
}

export async function createMiniMaxVisionAnalysis({
  imageBase64,
  prompt = '请简洁描述这张照片，并指出用户可能需要我注意的关键信息。',
}: {
  imageBase64: string;
  prompt?: string;
}) {
  const url = `${getApiBaseUrl()}/v1/coding_plan/vlm`;
  const response = await fetchAi(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getMiniMaxApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      image_url: `data:image/jpeg;base64,${imageBase64}`,
    }),
  }, 'MiniMax VLM request failed');

  const payload = await readJsonResponse(response, 'MiniMax VLM request failed', url);
  const statusCode = payload.base_resp?.status_code;
  if (statusCode !== 0) {
    throw createAiRequestError('MiniMax VLM request failed', payload.base_resp?.status_msg || `MiniMax VLM failed with status ${statusCode}`, {
      url,
      statusCode,
      response: payload,
    });
  }

  if (typeof payload.content !== 'string' || !payload.content.trim()) {
    throw createAiRequestError('MiniMax VLM request failed', 'MiniMax VLM response did not include content.', {
      url,
      response: payload,
    });
  }

  return payload.content.trim();
}

async function createMessage({
  model,
  messages,
  system,
  maxTokens,
  tools,
}: {
  model: MiniMaxModel;
  messages: MiniMaxMessage[];
  system?: string;
  maxTokens: number;
  tools?: unknown[];
}) {
  const url = `${getAnthropicBaseUrl()}/v1/messages`;
  const response = await fetchAi(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getMiniMaxApiKey()}`,
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      ...(tools ? { tools } : {}),
      messages,
    }),
  }, 'MiniMax text request failed');

  return readJsonResponse(response, 'MiniMax text request failed', url);
}

async function runTool(toolUse: MiniMaxToolUseBlock) {
  if (toolUse.name !== 'web_search') {
    return `Unsupported tool: ${toolUse.name}`;
  }

  const query = typeof toolUse.input.query === 'string' ? toolUse.input.query : '';
  if (!query.trim()) {
    return 'Missing search query.';
  }

  const result = await webSearch(query);
  return JSON.stringify(result);
}

function normalizeContent(content: unknown): MiniMaxContentBlock[] {
  if (!Array.isArray(content)) return [];
  return content.filter((item): item is MiniMaxContentBlock => Boolean(item && typeof item === 'object' && 'type' in item));
}

function isTextBlock(block: MiniMaxContentBlock): block is MiniMaxTextBlock {
  return block.type === 'text';
}

function isToolUseBlock(block: MiniMaxContentBlock): block is MiniMaxToolUseBlock {
  return block.type === 'tool_use';
}

async function fetchAi(url: string, init: RequestInit, label: string) {
  try {
    return await fetch(url, init);
  } catch (error) {
    const wrapped = createAiRequestError(label, 'Network request failed before receiving a response.', {
      url,
      method: init.method || 'GET',
    }, error);
    logAiError(label, wrapped);
    throw wrapped;
  }
}

async function readJsonResponse(response: Response, label: string, url: string) {
  const text = await response.text();
  let payload: any;
  try {
    payload = JSON.parse(text);
  } catch {
    const error = createAiRequestError(label, `HTTP ${response.status} with non-JSON response`, {
      url,
      httpStatus: response.status,
      responsePreview: toResponsePreview(text),
    });
    logAiError(label, error);
    throw error;
  }

  if (!response.ok) {
    const message = payload.error?.message || payload.base_resp?.status_msg || JSON.stringify(payload);
    const error = createAiRequestError(label, `HTTP ${response.status} ${message}`, {
      url,
      httpStatus: response.status,
      response: payload,
    });
    logAiError(label, error);
    throw error;
  }

  return payload;
}

function getMiniMaxApiKey() {
  const token = MINIMAX_CONFIG.apiKey.trim();
  if (!token || token === 'replace-with-your-minimax-api-key') {
    throw new Error('MiniMax API key is not configured in mobile/src/config/secrets.ts.');
  }
  return token;
}

function getAnthropicBaseUrl() {
  return (MINIMAX_CONFIG.anthropicBaseUrl || MINIMAX_DEFAULTS.anthropicBaseUrl).replace(/\/+$/, '');
}

function getApiBaseUrl() {
  if (MINIMAX_CONFIG.apiBaseUrl) return MINIMAX_CONFIG.apiBaseUrl.replace(/\/+$/, '');
  return getAnthropicBaseUrl().replace(/\/anthropic$/, '');
}
