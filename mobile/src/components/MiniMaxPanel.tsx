import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { createMiniMaxReply, MiniMaxMessage } from '../services/minimax';

type MiniMaxPanelProps = {
  onThinkingChange: (thinking: boolean) => void;
};

const SYSTEM_PROMPT = [
  'You are the voice of a small expressive robot face.',
  'Reply in short, warm Chinese sentences.',
  'Keep responses concise enough to display on a phone screen.',
].join(' ');

export function MiniMaxPanel({ onThinkingChange }: MiniMaxPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [prompt, setPrompt] = useState('你好，介绍一下你自己');
  const [messages, setMessages] = useState<MiniMaxMessage[]>([]);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendPrompt() {
    const content = prompt.trim();
    if (!content || loading) return;

    const nextMessages: MiniMaxMessage[] = [...messages, { role: 'user', content }];
    setLoading(true);
    setError('');
    setReply('');
    onThinkingChange(true);

    try {
      const text = await createMiniMaxReply({
        apiKey,
        messages: nextMessages,
        system: SYSTEM_PROMPT,
      });
      const answer = text || '我暂时没有想到合适的回答。';
      setMessages([...nextMessages, { role: 'assistant', content: answer }]);
      setReply(answer);
      setPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MiniMax request failed.');
    } finally {
      setLoading(false);
      onThinkingChange(false);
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
        <Text style={styles.title}>MiniMax</Text>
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
        value={apiKey}
        onChangeText={setApiKey}
        placeholder="MiniMax API key"
        placeholderTextColor="rgba(235,244,255,0.46)"
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />

      <TextInput
        value={prompt}
        onChangeText={setPrompt}
        placeholder="和机器人说点什么"
        placeholderTextColor="rgba(235,244,255,0.46)"
        multiline
        style={[styles.input, styles.promptInput]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="发送给 MiniMax"
        onPress={sendPrompt}
        disabled={loading}
        style={({ pressed }) => [styles.sendButton, (pressed || loading) && styles.pressed]}
      >
        {loading ? <ActivityIndicator color="#08121f" /> : <Text style={styles.sendText}>发送</Text>}
      </Pressable>

      {reply ? <Text style={styles.reply}>{reply}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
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
    width: 292,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.25)',
    backgroundColor: 'rgba(8, 12, 20, 0.78)',
    gap: 10,
  },
  header: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: '#eef4ff',
    fontSize: 16,
    fontWeight: '800',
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
  sendButton: {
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
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
