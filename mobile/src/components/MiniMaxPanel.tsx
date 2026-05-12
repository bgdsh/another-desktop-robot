import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { VisionCamera } from './VisionCamera';
import { formatErrorDetails, getErrorMessage, logAiError } from '../services/aiDebug';
import { createRecording, playAudioUri, RobotRecording, stopRecording } from '../services/audio';
import { transcribeAudioUri } from '../services/asr';
import {
  createMiniMaxAgentReply,
  createMiniMaxSpeech,
  createMiniMaxVisionAnalysis,
  MiniMaxMessage,
} from '../services/minimax';

type MiniMaxPanelProps = {
  onThinkingChange: (thinking: boolean) => void;
};

const SYSTEM_PROMPT = [
  'You are the voice and agent brain of a small expressive robot face.',
  'Reply in short, warm Chinese sentences unless the user asks otherwise.',
  'Use web_search when the question may need current information.',
  'Do not mention internal tools unless the user asks.',
].join(' ');

export function MiniMaxPanel({ onThinkingChange }: MiniMaxPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [prompt, setPrompt] = useState('今天有什么新鲜事？');
  const [messages, setMessages] = useState<MiniMaxMessage[]>([]);
  const [reply, setReply] = useState('');
  const [status, setStatus] = useState('Ready');
  const [error, setError] = useState('');
  const [errorDetails, setErrorDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState<RobotRecording | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [toolsSummary, setToolsSummary] = useState('');

  async function sendPrompt(content = prompt) {
    const trimmed = content.trim();
    if (!trimmed || loading) return;

    const nextMessages: MiniMaxMessage[] = [...messages, { role: 'user', content: trimmed }];
    setLoading(true);
    setError('');
    setErrorDetails('');
    setReply('');
    setToolsSummary('');
    setStatus('Thinking');
    onThinkingChange(true);

    try {
      const result = await createMiniMaxAgentReply({
        messages: nextMessages,
        system: SYSTEM_PROMPT,
      });
      const answer = result.text || '我暂时没有想到合适的回答。';
      setMessages(result.messages);
      setReply(answer);
      setPrompt('');
      setToolsSummary(result.toolEvents.map(event => `${event.name}: ${String(event.input.query || '')}`).join('\n'));

      await speakIfEnabled(answer);

      setStatus('Ready');
    } catch (err) {
      setStatus('Error');
      logAiError('MiniMaxPanel.sendPrompt', err, { promptLength: trimmed.length, messageCount: nextMessages.length });
      setError(getErrorMessage(err, 'Agent request failed.'));
      setErrorDetails(formatErrorDetails(err));
    } finally {
      setLoading(false);
      onThinkingChange(false);
    }
  }

  async function analyzePhoto(imageBase64: string) {
    if (loading) return;

    setLoading(true);
    setError('');
    setErrorDetails('');
    setReply('');
    setToolsSummary('');
    setStatus('Seeing');
    onThinkingChange(true);

    try {
      const answer = await createMiniMaxVisionAnalysis({
        imageBase64,
        prompt: prompt.trim() || '请简洁描述这张照片，并指出用户可能需要我注意的关键信息。',
      });
      setReply(answer);
      setMessages(current => [...current, { role: 'assistant', content: answer }]);
      await speakIfEnabled(answer);
      setStatus('Ready');
    } catch (err) {
      setStatus('Error');
      logAiError('MiniMaxPanel.analyzePhoto', err, { imageBase64Length: imageBase64.length });
      setError(getErrorMessage(err, 'Vision request failed.'));
      setErrorDetails(formatErrorDetails(err));
    } finally {
      setLoading(false);
      onThinkingChange(false);
    }
  }

  async function speakIfEnabled(text: string) {
    if (!ttsEnabled) return;
    setStatus('Speaking');
    const audioUri = await createMiniMaxSpeech(text);
    await playAudioUri(audioUri);
  }

  async function toggleRecording() {
    if (loading) return;

    if (!recording) {
      setError('');
      setErrorDetails('');
      setStatus('Listening');
      try {
        const nextRecording = await createRecording();
        setRecording(nextRecording);
      } catch (err) {
        setStatus('Error');
        logAiError('MiniMaxPanel.startRecording', err);
        setError(getErrorMessage(err, 'Voice input failed.'));
        setErrorDetails(formatErrorDetails(err));
      }
      return;
    }

    setLoading(true);
    setError('');
    setErrorDetails('');
    setStatus('Transcribing');

    try {
      const uri = await stopRecording(recording);
      setRecording(null);
      if (!uri) throw new Error('Recording did not produce an audio file.');

      const transcript = await transcribeAudioUri(uri);
      if (!transcript) throw new Error('ASR returned an empty transcript.');
      setPrompt(transcript);
      await sendPrompt(transcript);
    } catch (err) {
      setStatus('Error');
      logAiError('MiniMaxPanel.toggleRecording', err, { hadRecording: Boolean(recording) });
      setError(getErrorMessage(err, 'Voice input failed.'));
      setErrorDetails(formatErrorDetails(err));
    } finally {
      setRecording(null);
      setLoading(false);
    }
  }

  if (!expanded) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="打开 MiniMax"
        onPress={() => setExpanded(true)}
        style={({ pressed }) => [styles.collapsed, pressed && styles.pressed]}
      >
        <Text style={styles.collapsedText}>AI</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>MiniMax Agent</Text>
          <Text style={styles.status}>{status}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="收起 MiniMax"
          onPress={() => setExpanded(false)}
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
        >
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>

      <TextInput
        value={prompt}
        onChangeText={setPrompt}
        placeholder="输入问题，agent 会按需联网搜索"
        placeholderTextColor="rgba(235,244,255,0.46)"
        multiline
        style={[styles.input, styles.promptInput]}
      />

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="发送给 MiniMax"
          onPress={() => sendPrompt()}
          disabled={loading || Boolean(recording)}
          style={({ pressed }) => [styles.sendButton, (pressed || loading) && styles.pressed]}
        >
          {loading && !recording ? <ActivityIndicator color="#08121f" /> : <Text style={styles.sendText}>发送</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? '停止录音' : '开始录音'}
          onPress={toggleRecording}
          disabled={loading && !recording}
          style={({ pressed }) => [
            styles.voiceButton,
            recording && styles.recordingButton,
            (pressed || (loading && !recording)) && styles.pressed,
          ]}
        >
          <Text style={styles.voiceText}>{recording ? '停止' : '语音'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="打开相机"
          onPress={() => setCameraOpen(value => !value)}
          disabled={loading || Boolean(recording)}
          style={({ pressed }) => [
            styles.cameraButton,
            cameraOpen && styles.cameraButtonActive,
            (pressed || loading || Boolean(recording)) && styles.pressed,
          ]}
        >
          <Text style={styles.voiceText}>相机</Text>
        </Pressable>
      </View>

      {cameraOpen ? <VisionCamera disabled={loading || Boolean(recording)} onCapture={analyzePhoto} /> : null}

      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: ttsEnabled }}
        onPress={() => setTtsEnabled(value => !value)}
        style={styles.toggleRow}
      >
        <View style={[styles.toggleDot, ttsEnabled && styles.toggleDotOn]} />
        <Text style={styles.toggleText}>TTS 自动播放</Text>
      </Pressable>

      <ScrollView style={styles.output} contentContainerStyle={styles.outputContent}>
        {toolsSummary ? <Text style={styles.toolText}>{toolsSummary}</Text> : null}
        {reply ? <Text style={styles.reply}>{reply}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {errorDetails ? (
          <View style={styles.errorDetailsBox}>
            <Text style={styles.errorDetailsTitle}>错误详情</Text>
            <Text selectable style={styles.errorDetails}>
              {errorDetails}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  collapsed: {
    position: 'absolute',
    left: 16,
    bottom: 18,
    width: 52,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.3)',
    backgroundColor: 'rgba(20, 34, 52, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedText: {
    color: '#eef4ff',
    fontSize: 16,
    fontWeight: '800',
  },
  panel: {
    position: 'absolute',
    left: 16,
    top: 18,
    bottom: 18,
    width: 316,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.25)',
    backgroundColor: 'rgba(8, 12, 20, 0.82)',
    gap: 10,
  },
  header: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: '#eef4ff',
    fontSize: 16,
    fontWeight: '800',
  },
  status: {
    marginTop: 2,
    color: 'rgba(235,244,255,0.62)',
    fontSize: 12,
    fontWeight: '700',
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  closeText: {
    color: '#eef4ff',
    fontSize: 26,
    lineHeight: 28,
  },
  input: {
    minHeight: 42,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.26)',
    backgroundColor: 'rgba(3, 8, 14, 0.72)',
    color: '#eef4ff',
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  promptInput: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  sendButton: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#66f0b1',
  },
  sendText: {
    color: '#08121f',
    fontSize: 15,
    fontWeight: '800',
  },
  voiceButton: {
    width: 58,
    height: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(120, 195, 255, 0.28)',
  },
  recordingButton: {
    backgroundColor: 'rgba(255, 107, 107, 0.88)',
  },
  cameraButton: {
    width: 58,
    height: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 214, 102, 0.28)',
  },
  cameraButtonActive: {
    backgroundColor: 'rgba(255, 214, 102, 0.88)',
  },
  voiceText: {
    color: '#eef4ff',
    fontSize: 14,
    fontWeight: '800',
  },
  toggleRow: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(235,244,255,0.6)',
  },
  toggleDotOn: {
    borderColor: '#66f0b1',
    backgroundColor: '#66f0b1',
  },
  toggleText: {
    color: '#eef4ff',
    fontSize: 13,
    fontWeight: '700',
  },
  output: {
    flex: 1,
  },
  outputContent: {
    gap: 8,
    paddingBottom: 8,
  },
  toolText: {
    color: '#9be7ff',
    fontSize: 12,
    lineHeight: 17,
  },
  reply: {
    color: '#eef4ff',
    fontSize: 14,
    lineHeight: 20,
  },
  error: {
    color: '#ff9b9b',
    fontSize: 12,
    lineHeight: 17,
  },
  errorDetailsBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 155, 155, 0.28)',
    backgroundColor: 'rgba(66, 12, 18, 0.42)',
    padding: 8,
    gap: 6,
  },
  errorDetailsTitle: {
    color: '#ffd1d1',
    fontSize: 12,
    fontWeight: '800',
  },
  errorDetails: {
    color: '#ffd1d1',
    fontFamily: 'monospace',
    fontSize: 10,
    lineHeight: 14,
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
