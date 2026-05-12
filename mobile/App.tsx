import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EmotionControls } from './src/components/EmotionControls';
import { MiniMaxPanel } from './src/components/MiniMaxPanel';
import { RobotFace } from './src/components/RobotFace';
import { useBlinking } from './src/components/useBlinking';
import { Emotion } from './src/types/robot';

const EMOTIONS: Emotion[] = ['happy', 'angry', 'sad', 'joyful'];

export default function App() {
  const [emotion, setEmotion] = useState<Emotion>('neutral');
  const [isTalking, setIsTalking] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isModelThinking, setIsModelThinking] = useState(false);
  const blink = useBlinking(emotion);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  function toggleEmotion(nextEmotion: Emotion) {
    setEmotion(current => (current === nextEmotion ? 'neutral' : nextEmotion));
  }

  return (
    <View style={styles.safeArea}>
      <StatusBar hidden />
      <View style={[styles.screen, isFullscreen && styles.fullscreenScreen]}>
        <RobotFace emotion={emotion} isTalking={isTalking} blink={blink} isFullscreen={isFullscreen} />
        {!isFullscreen ? (
          <>
            <MiniMaxPanel
              onThinkingChange={thinking => {
                setIsModelThinking(thinking);
                setIsTalking(thinking);
                setEmotion(thinking ? 'joyful' : 'neutral');
              }}
            />
            <EmotionControls
              emotions={EMOTIONS}
              activeEmotion={emotion}
              isTalking={isTalking || isModelThinking}
              onEmotionPress={toggleEmotion}
              onTalkPress={() => setIsTalking(value => !value)}
              onFullscreenPress={() => setIsFullscreen(true)}
            />
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="退出全屏"
            onPress={() => setIsFullscreen(false)}
            style={({ pressed }) => [styles.exitFullscreen, pressed && styles.exitFullscreenPressed]}
          >
            <Text style={styles.exitFullscreenText}>×</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#080b12',
  },
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#080b12',
  },
  fullscreenScreen: {
    backgroundColor: '#5cc8f9',
  },
  exitFullscreen: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    backgroundColor: 'rgba(5, 12, 22, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitFullscreenPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  exitFullscreenText: {
    color: '#ffffff',
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '300',
  },
});
