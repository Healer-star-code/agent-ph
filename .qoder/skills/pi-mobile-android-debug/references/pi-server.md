# Pi Server (Super-King) API

Base URL: `http://192.168.157.117:3000` (LAN) or relative (when deployed behind Nginx on port 81).

## Endpoints

### Health
```
GET /health
→ { "status": "ok" }
```

### Sessions
```
POST /sessions                    → { id, state }
GET  /sessions                    → { sessions: [...] }
GET  /sessions/:id/messages       → { messages: SuperKingMessage[] }
POST /sessions/:id/prompt         → { accepted: true }  (body: { message, images? })
POST /sessions/:id/abort          → { ok: true }
PATCH /sessions/:id               → { state }  (body: { name })
DELETE /sessions/:id
```

### SSE (web only)
```
GET /sessions/:id/events          → text/event-stream
```
**Does NOT work on RN Android** - use polling instead (see android-debugging.md).

### Other
```
GET  /models    → { models: [{ provider, id, name, reasoning, ... }] }
GET  /config    → { ... }
```

## Quick test with curl

```bash
# Health
curl http://192.168.157.117:3000/health

# Create session
curl -X POST http://192.168.157.117:3000/sessions \
  -H "Content-Type: application/json" -d '{}'

# Send prompt (replace SESSION_ID)
curl -X POST http://192.168.157.117:3000/sessions/SESSION_ID/prompt \
  -H "Content-Type: application/json" \
  -d '{"message": "你好"}'

# Poll messages
curl http://192.168.157.117:3000/sessions/SESSION_ID/messages
```

Or use the test script: `./scripts/test-pi-server.sh [url]`

## Message format (SuperKingMessage)

```typescript
{
  role: 'user' | 'assistant' | 'toolResult',
  content: Content[] | string,  // Content = { type: 'text', text } | { type: 'thinking', thinking } | { type: 'toolCall', ... }
  timestamp: number,
  stopReason?: string,  // present when assistant message is complete ('stop', 'tool_use', etc.)
  provider?: string,
  model?: string,
  usage?: { input, output, totalTokens, cost: { total } }
}
```

**Completion detection:** The last assistant message is complete when `stopReason` is set. Polling uses this to know when to stop.

## File uploads

Upload server runs on port 3001 (separate from pi server on 3000):
```
POST http://192.168.157.117:3001/upload
Headers: X-Filename: <filename>, Content-Type: application/octet-stream
Body: raw file bytes
→ { path: "/path/to/uploaded/file" }
```

On web, `/upload` is reverse-proxied by Nginx to port 3001.
On native, `getUploadUrl()` in `piApi.ts` points directly to port 3001.
