import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type VisionCameraProps = {
  disabled?: boolean;
  onCapture: (base64: string) => void;
};

export function VisionCamera({ disabled, onCapture }: VisionCameraProps) {
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  async function takePhoto() {
    if (disabled) return;
    const picture = await cameraRef.current?.takePictureAsync({
      base64: true,
      quality: 0.55,
      exif: false,
      skipProcessing: true,
    });

    if (picture?.base64) {
      onCapture(picture.base64);
    }
  }

  if (!permission?.granted) {
    return (
      <View style={styles.permissionBox}>
        <Text style={styles.permissionText}>需要相机权限</Text>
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
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="拍照并理解"
        onPress={takePhoto}
        disabled={disabled}
        style={({ pressed }) => [styles.captureButton, (pressed || disabled) && styles.pressed]}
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
