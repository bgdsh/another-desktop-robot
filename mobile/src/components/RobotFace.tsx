import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Emotion } from '../types/robot';

type RobotFaceProps = {
  emotion: Emotion;
  isTalking: boolean;
  blink: boolean;
  isFullscreen?: boolean;
};

export function RobotFace({ emotion, isTalking, blink, isFullscreen = false }: RobotFaceProps) {
  const talkAnim = useRef(new Animated.Value(0)).current;
  const antennaAnim = useRef(new Animated.Value(0)).current;
  const joyAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const viewport = useWindowDimensions();

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(antennaAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(antennaAnim, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [antennaAnim]);

  useEffect(() => {
    if (!isTalking) {
      talkAnim.setValue(0);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(talkAnim, {
          toValue: 1,
          duration: 140,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
        Animated.timing(talkAnim, {
          toValue: 0,
          duration: 110,
          easing: Easing.linear,
          useNativeDriver: false,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [isTalking, talkAnim]);

  useEffect(() => {
    if (emotion !== 'joyful') {
      joyAnim.setValue(0);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(joyAnim, {
          toValue: 1,
          duration: 420,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(joyAnim, {
          toValue: 0,
          duration: 420,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [emotion, joyAnim]);

  useEffect(() => {
    if (emotion !== 'angry') {
      shakeAnim.setValue(0);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shakeAnim, {
          toValue: 1,
          duration: 80,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: -1,
          duration: 80,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 0,
          duration: 80,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [emotion, shakeAnim]);

  const faceSize = Math.min(viewport.width * 0.6, viewport.height * 0.78);
  const headWidth = isFullscreen ? viewport.width : faceSize * 1.25;
  const headHeight = isFullscreen ? viewport.height : faceSize * 0.92;
  const mood = getMood(emotion);
  const fs = getFullscreenMetrics(viewport.width, viewport.height, emotion);
  const fullscreenTalkSize = clamp(viewport.height * 0.13, 52, 112);

  const antennaScale = antennaAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });
  const joyTranslateY = joyAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const angryTranslateX = shakeAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [-3, 0, 3],
  });
  const mouthHeight = talkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: isFullscreen
      ? [fs.mouthClosedHeight, fs.mouthOpenHeight]
      : [headHeight * mood.mouthClosed, headHeight * mood.mouthOpen],
  });
  const headTransform = isFullscreen
    ? []
    : [
        { translateY: joyTranslateY },
        { translateX: angryTranslateX },
      ];

  return (
    <View style={styles.stage} pointerEvents="none">
      {!isFullscreen ? (
        <View style={[styles.glow, { width: headWidth * 1.45, height: headHeight * 1.45 }]} />
      ) : null}
      <Animated.View
        style={[
          styles.headWrap,
          isFullscreen && styles.fullscreenHeadWrap,
          {
            width: headWidth,
            height: headHeight,
            transform: headTransform,
          },
        ]}
      >
        {!isFullscreen ? (
          <>
            <View style={[styles.ear, styles.leftEar, { backgroundColor: mood.accent }]} />
            <View style={[styles.ear, styles.rightEar, { backgroundColor: mood.accent }]} />
          </>
        ) : null}

        <View
          style={[
            styles.head,
            isFullscreen && styles.fullscreenHead,
            { borderColor: mood.accent, backgroundColor: isFullscreen ? mood.fullscreenHead : mood.head },
          ]}
        >
          {!isFullscreen ? (
            <>
              <Animated.View
                style={[
                  styles.antenna,
                  {
                    backgroundColor: mood.accent,
                    transform: [{ scaleY: antennaScale }],
                  },
                ]}
              />
              <View style={[styles.antennaTip, { backgroundColor: mood.accent }]} />
              <View style={[styles.visor, { borderColor: mood.visor }]} />
            </>
          ) : null}

          <Eyebrow side="left" emotion={emotion} isFullscreen={isFullscreen} metrics={fs} />
          <Eyebrow side="right" emotion={emotion} isFullscreen={isFullscreen} metrics={fs} />

          <View
            style={[
              styles.eyesRow,
              isFullscreen && {
                position: 'absolute',
                top: fs.eyeTop,
                width: fs.eyeSize * 2 + fs.eyeGap,
              },
            ]}
          >
            <Eye emotion={emotion} blink={blink} side="left" isFullscreen={isFullscreen} metrics={fs} />
            <Eye emotion={emotion} blink={blink} side="right" isFullscreen={isFullscreen} metrics={fs} />
          </View>

          {emotion === 'sad' ? (
            <>
              <View
                style={[
                  styles.tear,
                  styles.leftTear,
                  isFullscreen && {
                    top: fs.tearTop,
                    left: fs.tearSide,
                    width: fs.tearWidth,
                    height: fs.tearHeight,
                    borderRadius: fs.tearWidth,
                  },
                ]}
              />
              <View
                style={[
                  styles.tear,
                  styles.rightTear,
                  isFullscreen && {
                    top: fs.tearTop,
                    right: fs.tearSide,
                    width: fs.tearWidth,
                    height: fs.tearHeight,
                    borderRadius: fs.tearWidth,
                  },
                ]}
              />
            </>
          ) : null}

          {emotion === 'happy' || emotion === 'joyful' ? (
            <>
              <View
                style={[
                  styles.cheek,
                  styles.leftCheek,
                  isFullscreen && {
                    top: undefined,
                    bottom: fs.cheekBottom,
                    left: fs.cheekSide,
                    width: fs.cheekWidth,
                    height: fs.cheekHeight,
                    borderRadius: fs.cheekHeight,
                  },
                ]}
              />
              <View
                style={[
                  styles.cheek,
                  styles.rightCheek,
                  isFullscreen && {
                    top: undefined,
                    bottom: fs.cheekBottom,
                    right: fs.cheekSide,
                    width: fs.cheekWidth,
                    height: fs.cheekHeight,
                    borderRadius: fs.cheekHeight,
                  },
                ]}
              />
            </>
          ) : null}

          <Animated.View
            style={[
              styles.mouth,
              isFullscreen && styles.fullscreenMouth,
              {
                width: isFullscreen ? (isTalking ? fullscreenTalkSize : fs.mouthWidth) : headWidth * mood.mouthWidth,
                height: mouthHeight,
                borderRadius: isFullscreen ? (isTalking ? fullscreenTalkSize / 2 : fs.mouthRadius) : headWidth * 0.08,
                backgroundColor: mood.mouth,
                transform: isFullscreen ? [] : [{ translateY: headHeight * mood.mouthOffset }],
                bottom: isFullscreen ? fs.mouthBottom : '18%',
              },
            ]}
          />
        </View>
      </Animated.View>
    </View>
  );
}

function Eye({
  emotion,
  blink,
  side,
  isFullscreen,
  metrics,
}: {
  emotion: Emotion;
  blink: boolean;
  side: 'left' | 'right';
  isFullscreen: boolean;
  metrics: FullscreenMetrics;
}) {
  const mood = getMood(emotion);
  const isJoyful = emotion === 'joyful';
  const scaleY = blink ? 0.08 : mood.eyeScaleY;
  const rotate = side === 'left' ? mood.leftEyeRotate : mood.rightEyeRotate;

  return (
    <View
      style={[
        styles.eye,
        isFullscreen && {
          width: metrics.eyeSize,
          height: metrics.eyeSize,
          borderRadius: metrics.eyeSize / 2,
        },
        {
          backgroundColor: mood.eye,
          transform: [{ scaleY }, { rotate }],
        },
      ]}
    >
      {!isJoyful ? (
        <View
          style={[
            styles.pupil,
            isFullscreen && {
              width: metrics.pupilSize,
              height: metrics.pupilSize,
              borderRadius: metrics.pupilSize / 2,
            },
            { backgroundColor: mood.pupil },
          ]}
        />
      ) : null}
    </View>
  );
}

function Eyebrow({
  emotion,
  side,
  isFullscreen,
  metrics,
}: {
  emotion: Emotion;
  side: 'left' | 'right';
  isFullscreen: boolean;
  metrics: FullscreenMetrics;
}) {
  if (emotion === 'neutral' || emotion === 'joyful') return null;
  const mood = getMood(emotion);
  const rotate = side === 'left' ? mood.leftBrowRotate : mood.rightBrowRotate;

  return (
    <View
      style={[
        styles.eyebrow,
        side === 'left' ? styles.leftBrow : styles.rightBrow,
        isFullscreen && {
          top: metrics.browTop,
          width: metrics.browWidth,
          height: metrics.browHeight,
          borderRadius: metrics.browHeight,
          ...(side === 'left' ? { left: metrics.browSide } : { right: metrics.browSide }),
        },
        {
          backgroundColor: mood.accent,
          transform: [{ rotate }],
        },
      ]}
    />
  );
}

function getMood(emotion: Emotion) {
  const base = {
    accent: '#58d5ff',
    visor: '#143e5d',
    head: '#111a28',
    fullscreenHead: '#5cc8f9',
    eye: '#9be7ff',
    pupil: '#0b2740',
    mouth: '#62d9ff',
    eyeScaleY: 1,
    leftEyeRotate: '0deg',
    rightEyeRotate: '0deg',
    leftBrowRotate: '0deg',
    rightBrowRotate: '0deg',
    mouthWidth: 0.28,
    mouthClosed: 0.035,
    mouthOpen: 0.14,
    mouthOffset: 0.22,
  };

  if (emotion === 'happy') {
    return {
      ...base,
      accent: '#58f2ad',
      fullscreenHead: '#61d9ad',
      eye: '#b8ffd9',
      mouth: '#66f0b1',
      eyeScaleY: 0.72,
      leftBrowRotate: '-8deg',
      rightBrowRotate: '8deg',
      mouthWidth: 0.34,
      mouthClosed: 0.05,
      mouthOpen: 0.17,
    };
  }

  if (emotion === 'angry') {
    return {
      ...base,
      accent: '#ff6b6b',
      fullscreenHead: '#ef5350',
      eye: '#ffb0a8',
      mouth: '#ff6b6b',
      leftEyeRotate: '7deg',
      rightEyeRotate: '-7deg',
      leftBrowRotate: '18deg',
      rightBrowRotate: '-18deg',
      mouthWidth: 0.22,
      mouthClosed: 0.035,
      mouthOpen: 0.09,
    };
  }

  if (emotion === 'sad') {
    return {
      ...base,
      accent: '#79a8ff',
      fullscreenHead: '#7bb8d4',
      eye: '#a8c6ff',
      mouth: '#7ca8ff',
      eyeScaleY: 0.82,
      leftBrowRotate: '12deg',
      rightBrowRotate: '-12deg',
      mouthWidth: 0.24,
      mouthClosed: 0.03,
      mouthOpen: 0.08,
      mouthOffset: 0.25,
    };
  }

  if (emotion === 'joyful') {
    return {
      ...base,
      accent: '#ffd666',
      fullscreenHead: '#f5c84c',
      eye: '#fff0a6',
      mouth: '#ffd666',
      eyeScaleY: 0.42,
      leftEyeRotate: '12deg',
      rightEyeRotate: '-12deg',
      mouthWidth: 0.38,
      mouthClosed: 0.07,
      mouthOpen: 0.2,
    };
  }

  return base;
}

type FullscreenMetrics = ReturnType<typeof getFullscreenMetrics>;

function getFullscreenMetrics(width: number, height: number, emotion: Emotion) {
  const eyeSize = clamp(height * 0.3, 74, 156);
  const pupilSize = emotion === 'sad'
    ? clamp(eyeSize * 0.56, 42, 92)
    : clamp(eyeSize * 0.34, 30, 76);
  const eyeGap = clamp(eyeSize * 1.08, 64, 172);
  const eyeTop = height * 0.5 - eyeSize * 0.5;
  const browWidth = clamp(eyeSize * 0.95, 70, 148);
  const browHeight = clamp(eyeSize * 0.13, 10, 20);
  const eyeRowLeft = (width - (eyeSize * 2 + eyeGap)) / 2;
  const browSide = Math.max(24, eyeRowLeft + eyeSize * 0.08);
  const mouthWidth = isWideMouth(emotion)
    ? clamp(height * 0.48, 130, 280)
    : clamp(height * 0.35, 84, 180);
  const mouthClosedHeight = getFullscreenMouthClosedHeight(height, emotion);

  return {
    eyeTop,
    eyeGap,
    eyeSize,
    pupilSize,
    browTop: Math.max(18, eyeTop - eyeSize * 0.36),
    browSide,
    browWidth,
    browHeight,
    mouthBottom: height * 0.18,
    mouthWidth,
    mouthClosedHeight,
    mouthOpenHeight: clamp(height * 0.13, 52, 112),
    mouthRadius: isWideMouth(emotion) ? clamp(height * 0.07, 28, 70) : clamp(height * 0.02, 8, 18),
    cheekBottom: height * 0.29,
    cheekSide: Math.max(28, eyeRowLeft - eyeSize * 0.12),
    cheekWidth: clamp(eyeSize * 0.58, 42, 100),
    cheekHeight: clamp(eyeSize * 0.22, 24, 72),
    tearTop: eyeTop + eyeSize * 0.54,
    tearSide: eyeRowLeft + eyeSize * 0.5,
    tearWidth: clamp(eyeSize * 0.16, 12, 32),
    tearHeight: clamp(eyeSize * 0.28, 18, 48),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function isWideMouth(emotion: Emotion) {
  return emotion === 'happy' || emotion === 'joyful';
}

function getFullscreenMouthClosedHeight(height: number, emotion: Emotion) {
  if (emotion === 'neutral') return clamp(height * 0.02, 8, 18);
  if (emotion === 'happy') return clamp(height * 0.13, 54, 120);
  if (emotion === 'angry') return clamp(height * 0.07, 28, 64);
  if (emotion === 'sad') return clamp(height * 0.1, 40, 90);
  return clamp(height * 0.17, 70, 155);
}

const styles = StyleSheet.create({
  stage: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(83, 189, 255, 0.08)',
    shadowColor: '#58d5ff',
    shadowOpacity: 0.7,
    shadowRadius: 42,
  },
  headWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenHeadWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  head: {
    width: '100%',
    height: '100%',
    borderWidth: 4,
    borderRadius: 42,
    backgroundColor: '#111a28',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#58d5ff',
    shadowOpacity: 0.36,
    shadowRadius: 30,
  },
  fullscreenHead: {
    borderWidth: 0,
    borderRadius: 0,
    shadowOpacity: 0,
    overflow: 'hidden',
  },
  antenna: {
    position: 'absolute',
    top: -44,
    width: 8,
    height: 44,
    borderRadius: 99,
  },
  antennaTip: {
    position: 'absolute',
    top: -62,
    width: 24,
    height: 24,
    borderRadius: 99,
  },
  ear: {
    position: 'absolute',
    zIndex: 0,
    top: '35%',
    width: 32,
    height: 80,
    borderRadius: 18,
    opacity: 0.75,
  },
  leftEar: {
    left: -20,
  },
  rightEar: {
    right: -20,
  },
  visor: {
    position: 'absolute',
    top: '17%',
    width: '78%',
    height: '18%',
    borderTopWidth: 2,
    borderRadius: 99,
    opacity: 0.72,
  },
  eyesRow: {
    width: '66%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eye: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#8ee8ff',
    shadowOpacity: 0.8,
    shadowRadius: 14,
  },
  pupil: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  eyebrow: {
    position: 'absolute',
    top: '25%',
    width: 74,
    height: 10,
    borderRadius: 99,
  },
  leftBrow: {
    left: '23%',
  },
  rightBrow: {
    right: '23%',
  },
  cheek: {
    position: 'absolute',
    top: '58%',
    width: 32,
    height: 12,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 120, 160, 0.5)',
  },
  leftCheek: {
    left: '22%',
  },
  rightCheek: {
    right: '22%',
  },
  tear: {
    position: 'absolute',
    top: '55%',
    width: 14,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#6bb7ff',
  },
  leftTear: {
    left: '32%',
  },
  rightTear: {
    right: '32%',
  },
  mouth: {
    position: 'absolute',
    bottom: '18%',
  },
  fullscreenMouth: {
    alignSelf: 'center',
  },
});
