import { Audio } from 'expo-av';

export async function requestMicrophonePermission() {
  const result = await Audio.requestPermissionsAsync();
  return result.granted;
}

export async function createRecording() {
  const granted = await requestMicrophonePermission();
  if (!granted) {
    throw new Error('Microphone permission was not granted.');
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });

  const recording = new Audio.Recording();
  await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
  await recording.startAsync();
  return recording;
}

export async function stopRecording(recording: Audio.Recording) {
  await recording.stopAndUnloadAsync();
  return recording.getURI();
}

export async function playAudioUri(uri: string) {
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: false,
    playsInSilentModeIOS: true,
  });

  const { sound } = await Audio.Sound.createAsync({ uri });
  await sound.playAsync();
  return sound;
}
