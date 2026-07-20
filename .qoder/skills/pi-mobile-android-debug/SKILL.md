---
name: pi-mobile-android-debug
description: Debug and deploy the pi-mobile Expo Android app (超级小金). Use when the mobile app doesn't work (chat fails, keyboard issues), when building/verifying APKs via EAS, when testing the pi server, or when investigating AndroidManifest issues (usesCleartextTraffic, windowSoftInputMode, config plugins). Covers the full cycle: server test, EAS build, APK download/verification, manifest parsing, and root-cause debugging of RN Android issues.
---

# Pi-Mobile Android Debug & Deploy

Debug, build, and deploy the 超级小金 (pi-mobile) Expo Android app. Covers the three areas that historically caused silent failures: Android manifest (cleartext traffic, keyboard), pi server connectivity, and EAS build/verify.

## When to use

- Mobile app builds and launches but chat doesn't work (empty responses, silent failure)
- Keyboard covers input bar on Android
- Need to build/verify/deploy a new APK
- Need to test if pi server is healthy and responding
- Need to verify AndroidManifest attributes in a built APK
- After modifying config plugins, to confirm changes took effect in the APK

## Quick diagnostic flow

When "chat doesn't work on mobile", run these in order:

1. **Test server** (rules out server-side issues):
   ```bash
   .qoder/skills/pi-mobile-android-debug/scripts/test-pi-server.sh
   ```
   If this fails, the server is down or unreachable - fix that first.

2. **Parse APK manifest** (finds missing attributes):
   ```bash
   python .qoder/skills/pi-mobile-android-debug/scripts/parse-axml.py path/to/app.apk
   ```
   Check for `usesCleartextTraffic=true` and `windowSoftInputMode=0x00000010`.

3. **Build + verify new APK** (after fixing config plugin):
   ```bash
   .qoder/skills/pi-mobile-android-debug/scripts/build-and-verify-apk.sh preview
   ```

## Root causes (historical)

### Chat silently fails on Android
**Cause:** `usesCleartextTraffic` missing from manifest. Android 9+ blocks all HTTP requests by default. The pi server uses `http://` (LAN), so every `fetch()` fails silently.
**Fix:** Config plugin (`plugins/withKeyboardResize.js`) sets `application.$['android:usesCleartextTraffic'] = 'true'`.
**Why app.json's field doesn't work:** Expo SDK 57 doesn't reliably apply the `usesCleartextTraffic` field to the manifest. Config plugin is the only reliable way.

### Keyboard covers input bar
**Cause:** `windowSoftInputMode` not set to `adjustResize`.
**Fix:** Config plugin sets `act.$['android:windowSoftInputMode'] = 'adjustResize'` on ALL activities. In the manifest, this appears as `0x00000010` (aapt2 compiles flag values to integers).

### SSE streaming doesn't work on RN Android
**Cause:** RN's `XMLHttpRequest` doesn't update `responseText` during chunked streaming on Android.
**Fix:** Use polling (`GET /sessions/:id/messages` every 1.5s) instead of SSE on native. See `chatStore.ts` `startPollingLoop()`. SSE still works on web.

## Scripts

| Script | Purpose |
|--------|---------|
| `scripts/parse-axml.py <apk>` | Parse APK's binary AndroidManifest.xml, print as readable XML. Resolves resource IDs to attribute names. |
| `scripts/test-pi-server.sh [url]` | Test pi server: health check, create session, send prompt, poll for response. |
| `scripts/build-and-verify-apk.sh [profile]` | EAS build + download + verify ZIP + parse manifest + check critical attributes. |

## References

- `references/android-debugging.md` - Manifest debugging, RN Android pitfalls, AXML format notes, keyboard fix
- `references/pi-server.md` - API endpoints, curl examples, message format, file uploads
- `references/eas-build.md` - Build profiles, manual build steps, common build issues, web deployment

## Key files in the project

- `plugins/withKeyboardResize.js` - Config plugin: sets `usesCleartextTraffic` and `windowSoftInputMode`
- `app.json` - Expo config (has `usesCleartextTraffic: true` but needs plugin to actually apply it)
- `src/api/piApi.ts` - API layer: `detectApiBase()`, REST calls, SSE client (web), polling support (native)
- `src/store/chatStore.ts` - Zustand store: `startPollingLoop()` (native), `subscribeToSession()` (web SSE)
- `eas.json` - Build profiles (`preview`, `production`)
- `AGENTS.md` - Project context (SDK 57, no tests, Chinese UI strings)

## Config plugin pattern

When you need to add/modify a manifest attribute, edit `plugins/withKeyboardResize.js`:

```js
const { withAndroidManifest } = require('@expo/config-plugins')
function withKeyboardResize(config) {
  return withAndroidManifest(config, (config) => {
    const app = config.modResults.manifest.application[0]
    if (!app.$) app.$ = {}
    app.$['android:SOME_ATTRIBUTE'] = 'value'  // on <application>
    // Or on activities:
    for (const act of app.activity || []) {
      if (!act.$) act.$ = {}
      act.$['android:SOME_ATTRIBUTE'] = 'value'
    }
    return config
  })
}
module.exports = withKeyboardResize
```

After editing, rebuild with `--clear-cache` to ensure the change takes effect.

## Server info

- Pi server: `http://192.168.157.117:3000` (LAN)
- Upload server: `http://192.168.157.117:3001` (file uploads)
- Web deployment: Docker + Nginx on port 81, reverse proxy to pi server on 3000
- App package: `com.superking.pi_mobile`
- Expo project ID: `22ca5529-da13-46cb-8bce-1ced7ec6d2aa`
- Owner: `luli210s-team`
