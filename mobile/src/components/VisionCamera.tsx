import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getErrorMessage, logAiError } from '../services/aiDebug';

type VisionCameraProps = {
  disabled?: boolean;
  onCapture: (base64: string) => void;
};

export function VisionCamera({ disabled, onCapture }: VisionCameraProps) {
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [mountError, setMountError] = useState('');

  useEffect(() => {
    setCameraReady(false);
    setMountError('');
  }, []);

  async function takePhoto() {
    if (disabled || !cameraReady) return;

    try {
      const picture = await cameraRef.current?.takePictureAsync({
        base64: true,
        quality: 0.55,
        exif: false,
        skipProcessing: true,
      });

      if (picture?.base64) {
        onCapture(picture.base64);
      }
    } catch (error) {
      logAiError('VisionCamera.takePhoto', error);
      setMountError(getErrorMessage(error, '拍照失败'));
    }
  }

  if (!permission) {
    return (
      <View style={styles.permissionBox}>
        <Text style={styles.permissionText}>正在检查相机权限...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionBox}>
        <Text style={styles.permissionText}>{permission.canAskAgain ? '需要相机权限' : '相机权限已被拒绝'}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="授予相机权限"
          onPress={requestPermission}
          style={({ pressed }) => [styles.permissionButton, pressed && styles.pressed]}
        >
          <Text style={styles.permissionButtonText}>授权</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.cameraBox}>
      <CameraView
        ref={cameraRef}
        active={!disabled}
        style={styles.camera}
        facing="back"
        mode="picture"
        onCameraReady={() => {
          setCameraReady(true);
          setMountError('');
        }}
        onMountError={event => {
          const message = event.message || '相机预览启动失败';
          logAiError('VisionCamera.onMountError', message);
          setCameraReady(false);
          setMountError(message);
        }}
      />
      {cameraReady && !mountError ? null : (
        <View pointerEvents="none" style={styles.cameraOverlay}>
          <Text style={styles.cameraStatus}>{mountError || '相机启动中...'}</Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="拍照并理解"
        onPress={takePhoto}
        disabled={disabled || !cameraReady}
        style={({ pressed }) => [styles.captureButton, (pressed || disabled || !cameraReady) && styles.pressed]}
      >
        <Text style={styles.captureText}>拍照理解</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  permissionBox: {
    height: 116,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(120, 195, 255, 0.26)',
    backgroundColor: 'rgba(3, 8, 14, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  permissionText: {
    color: '#eef4ff',
    fontSize: 13,
    fontWeight: '700',
  },
  permissionButton: {
    height: 34,
    minWidth: 72,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#66f0b1',
  },
  permissionButtonText: {
    color: '#08121f',
    fontSize: 14,
    fontWeight: '800',
  },
  cameraBox: {
    height: 126,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#02060a',
  },
  camera: {
    ...StyleSheet.absoluteFillObject,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: 'rgba(2, 6, 10, 0.58)',
  },
  cameraStatus: {
    color: '#eef4ff',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
    textAlign: 'center',
  },
  captureButton: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(102, 240, 177, 0.92)',
  },
  captureText: {
    color: '#08121f',
    fontSize: 13,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.98 }],
  },
});
