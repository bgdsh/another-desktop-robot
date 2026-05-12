import { MiniMaxModel } from '../services/minimax';

export const MINIMAX_CONFIG = {
  anthropicBaseUrl: 'https://api.minimax.io/anthropic',
  apiBaseUrl: 'https://api.minimax.io',
  apiKey: 'replace-with-your-minimax-api-key',
  textModel: 'MiniMax-M2.7' as MiniMaxModel,
  ttsModel: 'speech-2.8-turbo',
  ttsVoiceId: 'Chinese (Mandarin)_Cute_Spirit',
  asrBaseUrl: '',
  asrApiKey: '',
  asrModel: 'gpt-4o-mini-transcribe',
};
