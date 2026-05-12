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

The MiniMax panel opens from the `AI` button in the lower-left corner. Paste a MiniMax API key at runtime to test text replies; real keys should not be committed.
