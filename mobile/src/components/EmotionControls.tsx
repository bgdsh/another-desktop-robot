import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Emotion } from '../types/robot';

type EmotionControlsProps = {
  emotions: Emotion[];
  activeEmotion: Emotion;
  isTalking: boolean;
  onEmotionPress: (emotion: Emotion) => void;
  onTalkPress: () => void;
  onFullscreenPress: () => void;
};

const EMOTION_LABELS: Record<Emotion, { glyph: string; label: string }> = {
  neutral: { glyph: '○', label: '静' },
  happy: { glyph: '😊', label: '喜' },
  angry: { glyph: '😠', label: '怒' },
  sad: { glyph: '😢', label: '哀' },
  joyful: { glyph: '😆', label: '乐' },
};

export function EmotionControls({
  emotions,
  activeEmotion,
  isTalking,
  onEmotionPress,
  onTalkPress,
  onFullscreenPress,
}: EmotionControlsProps) {
  return (
    <View style={styles.controls}>
      {emotions.map(emotion => {
        const item = EMOTION_LABELS[emotion];
        const active = activeEmotion === emotion;
        return (
          <Pressable
            key={emotion}
            onPress={() => onEmotionPress(emotion)}
            style={({ pressed }) => [
              styles.button,
              active && styles.activeButton,
              pressed && styles.pressedButton,
            ]}
          >
            <Text style={styles.glyph}>{item.glyph}</Text>
            <Text style={styles.label}>{item.label}</Text>
          </Pressable>
        );
      })}
      <View style={styles.separator} />
      <Pressable
        onPress={onTalkPress}
        style={({ pressed }) => [
          styles.button,
          isTalking && styles.talkButton,
          pressed && styles.pressedButton,
        ]}
      >
        <Text style={styles.glyph}>🗣</Text>
        <Text style={styles.label}>说话</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="全屏"
        onPress={onFullscreenPress}
        style={({ pressed }) => [styles.iconButton, pressed && styles.pressedButton]}
      >
        <Text style={styles.fullscreenGlyph}>⛶</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    position: 'absolute',
    top: 18,
    right: 16,
    bottom: 18,
    width: 86,
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.25)',
    backgroundColor: 'rgba(8, 12, 20, 0.72)',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  button: {
    width: 66,
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.3)',
    backgroundColor: 'rgba(20, 34, 52, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
  },
  activeButton: {
    borderColor: '#58f2ad',
    backgroundColor: 'rgba(44, 117, 90, 0.86)',
  },
  talkButton: {
    borderColor: '#ffd666',
    backgroundColor: 'rgba(111, 83, 24, 0.9)',
  },
  pressedButton: {
    transform: [{ scale: 0.97 }],
  },
  glyph: {
    fontSize: 20,
  },
  label: {
    color: '#eef4ff',
    fontSize: 14,
    fontWeight: '700',
  },
  separator: {
    width: 48,
    height: 1,
    backgroundColor: 'rgba(170, 208, 255, 0.28)',
  },
  iconButton: {
    width: 46,
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.3)',
    backgroundColor: 'rgba(20, 34, 52, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenGlyph: {
    color: '#eef4ff',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
  },
});
