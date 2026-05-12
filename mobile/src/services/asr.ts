import { MINIMAX_CONFIG } from '../config/secrets';

export async function transcribeAudioUri(uri: string) {
  const baseUrl = MINIMAX_CONFIG.asrBaseUrl?.trim();
  const apiKey = MINIMAX_CONFIG.asrApiKey?.trim();

  if (!baseUrl || !apiKey) {
    throw new Error('ASR is not configured. Set asrBaseUrl and asrApiKey in mobile/src/config/secrets.ts.');
  }

  const formData = new FormData();
  formData.append('model', MINIMAX_CONFIG.asrModel || 'gpt-4o-mini-transcribe');
  formData.append('file', {
    uri,
    name: 'speech.m4a',
    type: 'audio/m4a',
  } as unknown as Blob);

  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/audio/transcriptions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`ASR request failed: HTTP ${response.status} ${text.slice(0, 300)}`);
  }

  try {
    const payload = JSON.parse(text);
    return String(payload.text || '').trim();
  } catch {
    return text.trim();
  }
}
