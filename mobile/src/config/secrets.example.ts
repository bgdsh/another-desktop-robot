import { MiniMaxModel } from '../services/minimax';

export const MINIMAX_CONFIG = {
  anthropicBaseUrl: 'https://api.minimax.io/anthropic',
  apiBaseUrl: 'https://api.minimax.io',
  apiKey: 'replace-with-your-minimax-api-key',
  textModel: 'MiniMax-M2.7' as MiniMaxModel,
  ttsModel: 'speech-2.8-hd',
  ttsVoiceId: 'Chinese (Mandarin)_Cute_Spirit',
  asrProvider: 'qwen-asr' as const,
  asrBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  asrApiKey: 'replace-with-your-dashscope-api-key',
  asrModel: 'qwen3-asr-flash',
  asrLanguage: 'zh',
  asrEnableItn: true,
};
