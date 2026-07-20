#!/usr/bin/env bash
# Build APK via EAS, download it, verify integrity, and parse the manifest.
#
# Usage:
#   ./build-and-verify-apk.sh [PROFILE]
#
# Default profile: preview (produces APK, internal distribution)
# Alternative: production
#
# Steps:
#   1. eas build --platform android --profile <profile> --non-interactive
#   2. Extract download URL from build output
#   3. Download APK with retries (expo.dev CDN can be slow)
#   4. Verify ZIP integrity (unzip -t)
#   5. Parse AndroidManifest.xml with parse-axml.py
#   6. Check for critical attributes (usesCleartextTraffic, windowSoftInputMode)
#
# Prerequisites: EXPO_TOKEN env var set, eas CLI installed.

set -euo pipefail

PROFILE="${1:-preview}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
OUTPUT_DIR="${3:-.}"

echo "=== EAS Build + Verify ==="
echo "Profile: $PROFILE"
echo ""

# 1. Build
echo "[1/5] Starting EAS build..."
BUILD_LOG=$(mktemp)
trap 'rm -f "$BUILD_LOG"' EXIT

eas build --platform android --profile "$PROFILE" --non-interactive 2>&1 | tee "$BUILD_LOG"

# 2. Extract download URL
echo ""
echo "[2/5] Extracting download URL..."
APK_URL=$(grep -oE 'https://expo\.dev/artifacts/[^ ]+\.apk' "$BUILD_LOG" | head -1)
if [ -z "$APK_URL" ]; then
  echo "FAIL: could not find APK URL in build output"
  echo "Check $BUILD_LOG manually"
  exit 1
fi
echo "  URL: $APK_URL"

# 3. Download with retries
APK_FILE="$OUTPUT_DIR/pi-mobile-$(date +%Y%m%d-%H%M).apk"
echo ""
echo "[3/5] Downloading APK to $APK_FILE..."
curl -L --retry 5 --retry-delay 10 --retry-max-time 600 \
  -o "$APK_FILE" "$APK_URL"
SIZE=$(stat -c%s "$APK_FILE" 2>/dev/null || stat -f%z "$APK_FILE" 2>/dev/null || echo 0)
echo "  Downloaded: $((SIZE / 1024 / 1024)) MB"

# 4. Verify ZIP integrity
echo ""
echo "[4/5] Verifying APK integrity..."
if unzip -t "$APK_FILE" > /dev/null 2>&1; then
  echo "  OK: ZIP structure valid"
else
  echo "  FAIL: APK is corrupted (unzip -t failed)"
  exit 1
fi

# 5. Parse manifest and check critical attributes
echo ""
echo "[5/5] Parsing AndroidManifest.xml..."
MANIFEST=$(python "$SCRIPT_DIR/parse-axml.py" "$APK_FILE" 2>&1)
echo "$MANIFEST" | head -30
echo ""

# Check critical attributes
echo "=== Critical Attribute Check ==="
if echo "$MANIFEST" | grep -q "usesCleartextTraffic=true"; then
  echo "  [OK] usesCleartextTraffic=true (HTTP cleartext allowed)"
else
  echo "  [FAIL] usesCleartextTraffic NOT set to true"
  echo "         -> Chat will fail on Android (HTTP blocked by default)"
  echo "         -> Fix: ensure config plugin sets application.\$['android:usesCleartextTraffic'] = 'true'"
fi

if echo "$MANIFEST" | grep -q "windowSoftInputMode=0x00000010"; then
  echo "  [OK] windowSoftInputMode=0x10 (adjustResize)"
elif echo "$MANIFEST" | grep -q "windowSoftInputMode"; then
  echo "  [WARN] windowSoftInputMode is set but not adjustResize (0x10)"
else
  echo "  [FAIL] windowSoftInputMode NOT set"
  echo "         -> Keyboard will cover input bar"
  echo "         -> Fix: config plugin should set activity.\$['android:windowSoftInputMode'] = 'adjustResize'"
fi

echo ""
echo "=== Done ==="
echo "APK: $APK_FILE"
echo "Install: adb install $APK_FILE"
