# Robot Face

This repository now contains two versions of the robot face:

- `web-static/`: the original static HTML/CSS/JS version, including the LAN diagnostics page.
- `mobile/`: the React Native / Expo version for phone-first local use.

## Static Web Version

```sh
cd web-static
python3 -m http.server 8000
```

Then visit `http://127.0.0.1:8000/index.html`.

## Mobile Version

```sh
cd mobile
npm install
npm run start
```

The mobile app targets Expo SDK 54 and is intended to run through Expo Go on Android first.

The MiniMax panel opens from the `AI` button in the lower-left corner. Configure `mobile/src/config/secrets.ts` locally for MiniMax text/TTS and optional ASR; real keys should not be committed.

MiniMax region hosts must match the key: global keys use `api.minimax.io`, mainland keys use `api.minimaxi.com`. TTS uses MiniMax `/v1/t2a_v2`; ASR is configured separately through an OpenAI-compatible transcription endpoint.

The AI panel also includes voice and camera controls. Audio recording/playback uses `expo-audio`; tap `相机`, grant permission, then `拍照理解` to send the photo to MiniMax VLM for visual understanding.
# another-desktop-robot
