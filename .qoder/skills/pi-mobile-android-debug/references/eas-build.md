# EAS Build Workflow

## Prerequisites

- `EXPO_TOKEN` environment variable set (get from expo.dev account settings)
- `eas` CLI installed (`npm i -g eas-cli`)
- `eas.json` configured with build profiles

## Build profiles (eas.json)

- `preview`: APK, internal distribution, `gradleCommand: :app:assembleRelease`
- `production`: APK, internal distribution

Both produce APK files (not AAB), suitable for direct installation.

## Build + download + verify (all-in-one)

```bash
./scripts/build-and-verify-apk.sh preview
```

This script: builds → extracts URL → downloads → verifies ZIP → parses manifest → checks critical attributes.

## Manual steps

### 1. Trigger build
```bash
eas build --platform android --profile preview --non-interactive
```

Output includes a download URL like:
```
https://expo.dev/artifacts/eas/w8L-9isQkAgO8GCjVr621eKX0fR8MSfCTgPIwtajP04.apk
```

### 2. Download APK
expo.dev CDN can be slow (3-4 MB/min for ~73 MB file). Use retries:
```bash
curl -L --retry 5 --retry-delay 10 --retry-max-time 600 \
  -o app.apk "https://expo.dev/artifacts/..."
```

### 3. Verify integrity
```bash
unzip -t app.apk > /dev/null && echo "OK" || echo "CORRUPT"
```

### 4. Parse manifest (verify fixes applied)
```bash
python scripts/parse-axml.py app.apk | grep -E "(usesCleartextTraffic|windowSoftInputMode)"
```

Expected output:
```
android:usesCleartextTraffic=true
android:windowSoftInputMode=0x00000010
```

### 5. Install on device
```bash
# Via adb (if device connected via USB)
adb install app.apk

# Or transfer APK file to phone and install manually
```

## Common build issues

### Build cache stale
If config plugin changes don't appear in manifest:
```bash
eas build --clear-cache --platform android --profile preview --non-interactive
```

### Build fails with auth error
```bash
eas login
# or set EXPO_TOKEN
```

### APK download keeps failing
expo.dev CDN is sometimes flaky. Keep retrying or download in a browser.

## Deployment (web version)

Web build (separate from APK):
```bash
npx expo export --platform web --output-dir dist
```

Then SCP `dist/` to server and rebuild Docker container. See `nginx.conf` for reverse proxy config (port 81 → pi server port 3000).
