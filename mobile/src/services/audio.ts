import {
  AudioModule,
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
  AudioRecorder,
} from 'expo-audio';

export type RobotRecording = AudioRecorder;

export async function requestMicrophonePermission() {
  const result = await requestRecordingPermissionsAsync();
  return result.granted;
}

export async function createRecording() {
  const granted = await requestMicrophonePermission();
  if (!granted) {
    throw new Error('Microphone permission was not granted.');
  }

  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
  });

  const recording = new AudioModule.AudioRecorder(RecordingPresets.HIGH_QUALITY);
  await recording.prepareToRecordAsync();
  recording.record();
  return recording;
}

export async function stopRecording(recording: RobotRecording) {
  await recording.stop();
  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
  });
  return recording.uri;
}

export async function playAudioUri(uri: string) {
  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
  });

  const player = createAudioPlayer({ uri });
  player.play();
  return player;
}
