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
  textModel: MiniMaxModel;
  maxTokens: number;
} = {
  anthropicBaseUrl: 'https://api.minimax.io/anthropic',
  textModel: 'MiniMax-M2.7',
  maxTokens: 512,
};

export type MiniMaxMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type CreateMiniMaxReplyOptions = {
  apiKey: string;
  messages: MiniMaxMessage[];
  model?: MiniMaxModel;
  system?: string;
  maxTokens?: number;
};

export async function createMiniMaxReply({
  apiKey,
  messages,
  model = MINIMAX_DEFAULTS.textModel,
  system,
  maxTokens = MINIMAX_DEFAULTS.maxTokens,
}: CreateMiniMaxReplyOptions) {
  const token = apiKey.trim();
  if (!token) {
    throw new Error('MiniMax API key is required.');
  }

  const response = await fetch(`${MINIMAX_DEFAULTS.anthropicBaseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`MiniMax text request failed: HTTP ${response.status}${detail ? ` ${detail}` : ''}`);
  }

  const payload = await response.json();
  const text = Array.isArray(payload.content)
    ? payload.content
        .filter((item: { type?: string }) => item.type === 'text')
        .map((item: { text?: string }) => item.text || '')
        .join('')
    : '';

  return text.trim();
}
