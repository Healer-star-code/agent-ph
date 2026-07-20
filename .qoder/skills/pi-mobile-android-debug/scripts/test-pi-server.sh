#!/usr/bin/env bash
# Test pi server (Super-King) connectivity and core chat endpoints.
#
# Usage:
#   ./test-pi-server.sh [SERVER_URL]
#
# Default: http://192.168.157.117:3000
#
# Tests: health check, create session, send prompt, poll messages until
# assistant responds. Exits 0 on success, 1 on failure.
#
# This is the first diagnostic when chat doesn't work on mobile - it rules
# out (or confirms) server-side issues vs app-side issues.

set -euo pipefail

SERVER="${1:-http://192.168.157.117:3000}"
PROMPT_TEXT="${2:-你好，请回复一句话确认你能正常工作。}"

echo "=== Pi Server Test ==="
echo "Server: $SERVER"
echo ""

# 1. Health check
echo "[1/4] Health check (GET /health)..."
HEALTH=$(curl -s -m 10 -w "\n%{http_code}" "$SERVER/health" 2>&1 || true)
HTTP_CODE=$(echo "$HEALTH" | tail -1)
BODY=$(echo "$HEALTH" | head -n -1)
if [ "$HTTP_CODE" != "200" ]; then
  echo "  FAIL: HTTP $HTTP_CODE"
  echo "  Body: $BODY"
  echo ""
  echo "Server is not reachable. Check:"
  echo "  - Is the pi server running? (docker ps | grep pi)"
  echo "  - Is the IP correct? (current: $SERVER)"
  echo "  - Firewall blocking the port?"
  exit 1
fi
echo "  OK: $BODY"
echo ""

# 2. Create session
echo "[2/4] Create session (POST /sessions)..."
SESSION_RESP=$(curl -s -m 10 -X POST "$SERVER/sessions" \
  -H "Content-Type: application/json" \
  -d '{}' 2>&1)
SESSION_ID=$(echo "$SESSION_RESP" | python -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null || echo "")
if [ -z "$SESSION_ID" ]; then
  echo "  FAIL: could not parse session ID"
  echo "  Response: $SESSION_RESP"
  exit 1
fi
echo "  OK: session=$SESSION_ID"
echo ""

# 3. Send prompt
echo "[3/4] Send prompt (POST /sessions/:id/prompt)..."
PROMPT_RESP=$(curl -s -m 30 -X POST "$SERVER/sessions/$SESSION_ID/prompt" \
  -H "Content-Type: application/json" \
  -d "{\"message\": \"$PROMPT_TEXT\"}" 2>&1)
echo "  Response: $PROMPT_RESP"
echo ""

# 4. Poll messages until assistant responds
echo "[4/4] Polling for assistant response (GET /sessions/:id/messages)..."
for i in $(seq 1 40); do
  sleep 1.5
  MSGS=$(curl -s -m 10 "$SERVER/sessions/$SESSION_ID/messages" 2>&1)

  # Check if last assistant message has stopReason
  ASSISTANT_TEXT=$(echo "$MSGS" | python -c "
import sys, json
try:
    data = json.load(sys.stdin)
    msgs = data.get('messages', [])
    for m in reversed(msgs):
        if m.get('role') == 'assistant':
            if m.get('stopReason'):
                content = m.get('content', '')
                if isinstance(content, list):
                    text = ''.join(c.get('text','') for c in content if c.get('type')=='text')
                else:
                    text = str(content)
                print(text[:200])
                break
except: pass
" 2>/dev/null || echo "")

  if [ -n "$ASSISTANT_TEXT" ]; then
    echo "  OK: assistant replied (after ${i} polls, ~$((i * 15))s)"
    echo "  Response: $ASSISTANT_TEXT"
    echo ""
    echo "=== ALL TESTS PASSED ==="
    echo "Server works. If mobile app still fails, the issue is in the app (likely usesCleartextTraffic)."
    exit 0
  fi
  echo "  poll $i: waiting..."
done

echo "  FAIL: no assistant response after 60s"
exit 1
