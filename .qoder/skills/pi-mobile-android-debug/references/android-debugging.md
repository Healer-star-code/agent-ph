# Android Debugging Guide

## Root Cause Checklist (when mobile app doesn't work)

When the app builds and launches but chat/features fail silently, check in this order:

### 1. usesCleartextTraffic (THE #1 culprit)

Android 9+ (API 28+) blocks ALL HTTP (non-HTTPS) requests by default. The pi server runs on `http://` (LAN), so every `fetch()` fails silently - no error thrown, no response, chat just doesn't work.

**Verify in built APK:**
```bash
python .qoder/skills/pi-mobile-android-debug/scripts/parse-axml.py app.apk | grep usesCleartextTraffic
# Should show: android:usesCleartextTraffic=true
```

**Fix:** `plugins/withKeyboardResize.js` sets this via config plugin:
```js
application.$['android:usesCleartextTraffic'] = 'true'
```

**Why app.json's `"usesCleartextTraffic": true` doesn't work:** Expo SDK 57 does NOT reliably apply this field to the AndroidManifest. The config plugin is the only reliable way.

### 2. windowSoftInputMode (keyboard issue)

If keyboard covers the input bar, `windowSoftInputMode` must be `adjustResize` (0x10). This makes the app window shrink when keyboard opens, letting flexbox reflow naturally.

**Verify:**
```bash
python .qoder/skills/pi-mobile-android-debug/scripts/parse-axml.py app.apk | grep windowSoftInputMode
# Should show: android:windowSoftInputMode=0x00000010
```

**Note:** `adjustResize` appears as `0x00000010` (not as a string) because aapt2 compiles flag values to integers.

**Fix:** Config plugin sets it on ALL activities:
```js
for (const act of activities) {
  act.$['android:windowSoftInputMode'] = 'adjustResize'
}
```

### 3. SSE doesn't work on RN Android

React Native's `XMLHttpRequest` does NOT update `responseText` during chunked streaming on Android. This means SSE (Server-Sent Events) fundamentally cannot work via XHR on RN Android 0.86.

**Symptom:** App sends message, but no streaming response appears (empty assistant bubble or infinite "thinking").

**Fix:** Use polling instead of SSE on native. See `src/store/chatStore.ts`:
```ts
if (Platform.OS !== 'web') {
  startPollingLoop(session.id, assistantMsg.id, onDone)  // poll GET /messages every 1.5s
} else {
  subscribeToSession(session.id, assistantMsg.id, onDone)  // SSE works on web
}
```

Polling checks `stopReason` on the last assistant message to detect completion.

### 4. Config plugin not applied

If you modify `plugins/withKeyboardResize.js` but the built APK doesn't reflect changes:
- Clean EAS build cache: `eas build --clear-cache --platform android`
- Verify the plugin is listed in `app.json`: `"plugins": ["./plugins/withKeyboardResize.js"]`
- Parse the built manifest to confirm changes took effect

## How to parse APK manifest

The APK's `AndroidManifest.xml` is binary AXML (not text XML). Use the parser script:

```bash
# Full manifest
python .qoder/skills/pi-mobile-android-debug/scripts/parse-axml.py app.apk

# Check specific attributes
python .qoder/skills/pi-mobile-android-debug/scripts/parse-axml.py app.apk | grep -E "(usesCleartextTraffic|windowSoftInputMode)"

# Extract and inspect raw binary
unzip -p app.apk AndroidManifest.xml > manifest.bin
python .qoder/skills/pi-mobile-android-debug/scripts/parse-axml.py manifest.bin
```

## AXML format notes

- Attribute names: aapt2 replaces well-known attribute name strings with resource IDs (from the resource map). The parser resolves these back to names (e.g. `usesCleartextTraffic`, `windowSoftInputMode`).
- Attribute values: flags/enums/bools are compiled to integers. `adjustResize` = 0x10, `true` = boolean, etc.
- String values remain as string pool references (shown in quotes).
- Resource references show as `@0x........`.

## KeyboardAvoidingView (JS-level fallback)

Even with `adjustResize`, some Android devices need a JS-level fallback. In `ChatScreen.tsx`:
```tsx
<KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}>
```

Use `behavior="padding"` on both platforms (not just iOS) for RN Android compatibility.
