# Repository Guidelines

## Structure

- `web-static/` contains the original static robot face web version.
- `web-static/index.html` contains the static robot face markup.
- `web-static/lan-test.html` contains the LAN diagnostics page.
- `web-static/css/base.css` contains reset, theme variables, scene layout, and orientation hints.
- `web-static/css/robot.css` contains robot face parts and base component positioning.
- `web-static/css/emotions.css` contains emotion and talking states.
- `web-static/css/ui.css` contains controls.
- `web-static/css/fullscreen.css` contains fullscreen layout, particles, and fullscreen-specific positioning.
- `web-static/js/app.js` contains state, interaction, blinking, pupil tracking, and fullscreen behavior.
- `mobile/` contains the React Native / Expo rewrite.
- `mobile/App.tsx` contains the mobile app shell.
- `mobile/src/components/` contains robot face and controls.
- `mobile/src/services/` contains MiniMax, audio, and hardware client integration code.
- `mobile/src/config/secrets.example.ts` documents MiniMax defaults. Keep `mobile/src/config/secrets.ts` private if local experiments need it.

## Local Run

Static web version:

```sh
cd web-static
python3 -m http.server 8000
```

Then visit `http://127.0.0.1:8000/index.html`.

Mobile version:

```sh
cd mobile
npm install
npm run start
```

Then open it with Expo Go on Android. The mobile app targets Expo SDK 54.

Before committing mobile changes, run:

```sh
cd mobile
npm run ts-check
npx expo install --check
```

## Editing Notes

- Keep files small and focused. Prefer adding a new focused file over growing one file too large.
- In non-fullscreen mobile mode, keep the controls on the right side of the landscape screen.
- In fullscreen mobile mode, the face background should fill the screen while facial features keep the same relative spacing as the normal mobile face and scale together.
- The mobile MiniMax panel reads the MiniMax key from ignored `mobile/src/config/secrets.ts`; do not hard-code real keys in tracked files.
- MiniMax keys must match their region host: global uses `api.minimax.io`, mainland uses `api.minimaxi.com`.
- MiniMax TTS uses `/v1/t2a_v2`; ASR is not provided by the MiniMax docs currently, so mobile ASR is configured through an OpenAI-compatible transcription endpoint in local secrets.
- Mobile camera capture uses `expo-camera`; photos are sent to MiniMax VLM through `/v1/coding_plan/vlm` as JPEG data URLs.
- Mobile recording and playback use `expo-audio`, not deprecated `expo-av`.
- Test normal and fullscreen states after layout changes.
- Do not commit generated Expo state, installed dependencies, screenshots, or real MiniMax secrets.
