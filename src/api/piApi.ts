// API layer - talks to Super-King (pi) server via REST + SSE
// Mirrors the web version's piApi.ts, adapted for React Native.
//
// Streaming strategy by platform:
// - Web: browser's native EventSource (reliable, true streaming)
// - Native (Android): Expo native module (OkHttp EventSource) - true streaming
//   at the socket level, bypassing RN's broken XHR streaming.
// - Native fallback: XHR-based polling (if native module not built)

import { Platform } from 'react-native'
import type {
  SessionInfo, Message, ModelProvider, ConfigInfo,
  SkillInfo, PermissionRequest, QuestionInfo, MessageAttachment,
} from '../types'

// Conditionally load the native SSE module (OkHttp EventSource).
// On web, skip (browser EventSource is used instead).
// On native, if the module is built, we get true streaming. If not (old build),
// we fall back to XHR-based SSE or polling.
let SseNative: any = null
if (Platform.OS !== 'web') {
  try {
    SseNative = require('../../modules/sse-native/src').default
  } catch {
    // Native module not available (not built or not linked)
  }
}

export const hasNativeSSE = SseNative !== null

type SSEListener = (event: { data: string | null }) => void

interface SSEConnection {
  addEventListener: (type: 'open' | 'message' | 'error', listener: SSEListener) => void
  close: () => void
}

// Native SSE client using OkHttp EventSource via Expo native module.
// This gives true token-by-token streaming on Android, matching native AI
// apps (ChatGPT, Doubao). OkHttp reads the HTTP response at the socket level
// and fires onEvent callbacks as chunks arrive over TCP.
class NativeSSEClient implements SSEConnection {
  private openListeners: SSEListener[] = []
  private messageListeners: SSEListener[] = []
  private errorListeners: SSEListener[] = []
  private subscriptions: Array<{ remove: () => void }> = []
  private closed = false

  constructor(url: string) {
    this.subscriptions.push(
      SseNative.addListener('onOpen', () => {
        for (const cb of this.openListeners) cb({ data: null })
      })
    )
    this.subscriptions.push(
      SseNative.addListener('onMessage', (event: { data: string }) => {
        for (const cb of this.messageListeners) cb({ data: event.data })
      })
    )
    this.subscriptions.push(
      SseNative.addListener('onError', (event: { message: string }) => {
        if (this.closed) return
        for (const cb of this.errorListeners) cb({ data: event.message || 'connection error' })
      })
    )
    this.subscriptions.push(
      SseNative.addListener('onClose', () => {
        if (this.closed) return
        for (const cb of this.errorListeners) cb({ data: 'connection closed' })
      })
    )

    SseNative.connect(url).catch((err: any) => {
      for (const cb of this.errorListeners) cb({ data: String(err?.message || err) })
    })
  }

  addEventListener(type: 'open' | 'message' | 'error', listener: SSEListener): void {
    if (type === 'open') this.openListeners.push(listener)
    else if (type === 'message') this.messageListeners.push(listener)
    else if (type === 'error') this.errorListeners.push(listener)
  }

  close(): void {
    this.closed = true
    SseNative.close().catch(() => {})
    for (const sub of this.subscriptions) {
      try { sub.remove() } catch { /* ignore */ }
    }
    this.subscriptions = []
  }
}

// XHR-based SSE client - fallback when the native module is not available.
// Uses onprogress + 250ms polling safety net, but responseText may not update
// until the response completes on RN Android, making this unreliable.
class XhrSSEClient implements SSEConnection {
  private xhr: XMLHttpRequest
  private openListeners: SSEListener[] = []
  private messageListeners: SSEListener[] = []
  private errorListeners: SSEListener[] = []
  private lastIndex = 0
  private buffer = ''
  private closed = false
  private pollTimer: ReturnType<typeof setInterval> | null = null
  private opened = false

  constructor(url: string) {
    this.xhr = new XMLHttpRequest()
    this.xhr.open('GET', url, true)
    this.xhr.setRequestHeader('Accept', 'text/event-stream')
    this.xhr.setRequestHeader('Cache-Control', 'no-cache')

    const processChunk = () => {
      if (this.closed) return
      const full = this.xhr.responseText || ''
      if (full.length <= this.lastIndex) return
      if (!this.opened && this.xhr.status >= 200 && this.xhr.status < 400) {
        this.opened = true
        for (const cb of this.openListeners) cb({ data: null })
      }
      const newText = full.substring(this.lastIndex)
      this.lastIndex = full.length
      this.buffer += newText
      const parts = this.buffer.split(/\r?\n\r?\n/)
      this.buffer = parts.pop() || ''
      for (const part of parts) {
        if (!part.trim()) continue
        let data = ''
        for (const line of part.split(/\r?\n/)) {
          if (line.startsWith('data:')) {
            data += line.slice(5).replace(/^ /, '') + '\n'
          }
        }
        if (data) {
          const payload = data.replace(/\n$/, '')
          for (const cb of this.messageListeners) cb({ data: payload })
        }
      }
    }

    this.xhr.onreadystatechange = () => {
      if (this.closed) return
      if (this.xhr.readyState === 2) {
        if (this.xhr.status >= 200 && this.xhr.status < 400) {
          if (!this.opened) {
            this.opened = true
            for (const cb of this.openListeners) cb({ data: null })
          }
        } else {
          for (const cb of this.errorListeners) cb({ data: `HTTP ${this.xhr.status}` })
          this.closed = true
          this.cleanup()
          return
        }
      }
      if (this.xhr.readyState === 3 || this.xhr.readyState === 4) {
        processChunk()
      }
      if (this.xhr.readyState === 4 && !this.closed) {
        for (const cb of this.errorListeners) cb({ data: 'connection closed' })
        this.closed = true
        this.cleanup()
      }
    }

    this.xhr.onprogress = processChunk
    this.xhr.onerror = () => {
      if (this.closed) return
      for (const cb of this.errorListeners) cb({ data: 'network error' })
      this.closed = true
      this.cleanup()
    }
    this.xhr.send()

    this.pollTimer = setInterval(() => {
      if (this.closed) { this.cleanup(); return }
      processChunk()
    }, 250)
  }

  private cleanup() {
    if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null }
  }

  addEventListener(type: 'open' | 'message' | 'error', listener: SSEListener): void {
    if (type === 'open') this.openListeners.push(listener)
    else if (type === 'message') this.messageListeners.push(listener)
    else if (type === 'error') this.errorListeners.push(listener)
  }

  close(): void {
    this.closed = true
    this.cleanup()
    try { this.xhr.abort() } catch { /* ignore */ }
  }
}

// Choose the best SSE implementation for the current platform:
// - Web: browser EventSource (true streaming)
// - Native with module: NativeSSEClient (OkHttp, true streaming)
// - Native without module: XhrSSEClient (fallback, unreliable streaming)
const SSEEventSource: any =
  Platform.OS === 'web'
    ? (globalThis as any).EventSource
    : (hasNativeSSE ? NativeSSEClient : XhrSSEClient)

// When deployed on the server (web), use relative URLs (Nginx reverse proxy handles API).
// When developing locally (Expo dev server on port 808x), use the full pi server URL.
// On native (Android/iOS), always use the full pi server URL directly.
function detectApiBase(): string {
  if (Platform.OS !== 'web') {
    return 'http://192.168.157.117:3000'
  }
  const port = typeof window !== 'undefined' ? window.location?.port : ''
  if (port && port.startsWith('808')) {
    return 'http://192.168.157.117:3000'
  }
  return ''
}

export const DEFAULT_API_BASE = detectApiBase()

let apiBase = DEFAULT_API_BASE

export function getApiBase(): string {
  return apiBase
}

export function setApiBase(url: string): void {
  const trimmed = url.trim()
  if (trimmed) apiBase = trimmed
}

// File upload endpoint. On web, '/upload' is served by Nginx reverse proxy to the
// upload server (port 3001). On native there is no proxy, so point directly at the
// upload server on the same host as the pi server but port 3001.
export function getUploadUrl(): string {
  if (Platform.OS === 'web') return '/upload'
  return apiBase.replace(/:\d+$/, ':3001') + '/upload'
}

// ---------------------------------------------------------------------------
// Internal fetch helper
// ---------------------------------------------------------------------------

function extractErrorMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined
  const err = (data as Record<string, unknown>).error
  if (err && typeof err === 'object') {
    const e = err as Record<string, unknown>
    if (typeof e.message === 'string') return e.message
    if (typeof e.code === 'string') return e.code
  }
  return undefined
}

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  options?: { timeoutMs?: number | null },
): Promise<T> {
  const timeoutMs = options?.timeoutMs === undefined ? 60000 : options?.timeoutMs
  const controller = timeoutMs === null ? undefined : new AbortController()
  const timer = timeoutMs === null ? undefined : setTimeout(() => controller?.abort(), timeoutMs)
  const base = getApiBase()
  const headers = new Headers(init?.headers)
  if (init?.body) {
    headers.set('Content-Type', 'application/json')
  }
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      signal: controller?.signal,
      headers,
    })
    let data: unknown
    try {
      data = await res.json()
    } catch {
      data = undefined
    }
    if (!res.ok) {
      const msg = extractErrorMessage(data) ?? `HTTP ${res.status}`
      throw new Error(msg)
    }
    return data as T
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    const message = err instanceof Error ? err.message : String(err)
    if (
      message.toLowerCase().includes('fetch') ||
      message.toLowerCase().includes('network') ||
      err instanceof TypeError
    ) {
      throw new Error(
        '暂时连接不上超级小金服务。请检查：1. 超级小金是否已经启动；2. 服务器地址是否填对。',
      )
    }
    throw err instanceof Error ? err : new Error(String(err))
  } finally {
    if (timer) clearTimeout(timer)
  }
}

// ---------------------------------------------------------------------------
// Super-king internal types (v0.80)
// ---------------------------------------------------------------------------

interface SuperKingSessionState {
  sessionId: string
  sessionName?: string
  model?: { provider: string; id: string }
  thinkingLevel: string
  isStreaming: boolean
  isCompacting: boolean
  steeringMode: 'all' | 'one-at-a-time'
  followUpMode: 'all' | 'one-at-a-time'
  autoCompactionEnabled: boolean
  messageCount: number
  pendingMessageCount: number
}

interface SuperKingSessionListItem {
  id: string
  createdAt: string | number
  lastActivityAt: string | number
  state?: SuperKingSessionState
  cwd?: string
  name?: string | null
  messageCount?: number
  model?: { provider: string; id: string }
}

interface SuperKingSessionCreateResponse {
  id: string
  state: SuperKingSessionState
}

type SuperKingContent =
  | { type: 'text'; text: string }
  | { type: 'thinking'; thinking: string; redacted?: boolean }
  | { type: 'toolCall'; id: string; name: string; arguments: unknown }
  | { type: 'image'; data: string; mimeType: string }

interface SuperKingMessage {
  role: 'user' | 'assistant' | 'toolResult'
  content: SuperKingContent[] | string
  timestamp: number
  provider?: string
  model?: string
  usage?: {
    input: number
    output: number
    totalTokens: number
    cost: { total: number }
  }
  stopReason?: string
  toolCallId?: string
  toolName?: string
  isError?: boolean
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

function toIso(value: string | number): string {
  return typeof value === 'number' ? new Date(value).toISOString() : value
}

function convertSession(s: SuperKingSessionListItem, fallbackCwd?: string): SessionInfo {
  const state = s.state
  const sessionName = s.name ?? state?.sessionName
  const cwd = s.cwd ?? fallbackCwd ?? ''
  const model = state?.model ?? s.model ?? null
  return {
    id: s.id,
    cwd,
    name: sessionName ?? undefined,
    created: toIso(s.createdAt),
    modified: toIso(s.lastActivityAt),
    firstMessage: sessionName ?? '',
    messageCount: state?.messageCount ?? s.messageCount ?? 0,
    active: false,
    model: model ? { provider: model.provider, modelId: model.id } : null,
  }
}

export async function createSession(_cwd?: string): Promise<SessionInfo> {
  const data = await requestJson<SuperKingSessionCreateResponse>('/sessions', {
    method: 'POST',
    body: JSON.stringify({}),
  })
  return convertSession(
    {
      id: data.id,
      createdAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      state: data.state,
    },
    _cwd,
  )
}

export async function listSessions(_cwd?: string): Promise<SessionInfo[]> {
  const data = await requestJson<{ sessions: SuperKingSessionListItem[] }>(`/sessions`)
  return data.sessions.map((s) => convertSession(s, _cwd))
}

export async function deleteSession(sessionId: string): Promise<void> {
  await requestJson<void>(`/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  })
}

export async function renameSession(sessionId: string, name: string, _cwd?: string): Promise<SessionInfo> {
  await requestJson<{ state: SuperKingSessionState }>(
    `/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    },
  )
  return {
    id: sessionId,
    cwd: _cwd ?? '',
    name,
    created: new Date().toISOString(),
    modified: new Date().toISOString(),
    firstMessage: name,
    messageCount: 0,
    active: false,
  }
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export interface PromptPayload {
  message: string
  images?: { name: string; mimeType: string; data: string }[]
}

export async function getMessages(sessionId: string, _cwd?: string): Promise<Message[]> {
  const data = await requestJson<{ messages: SuperKingMessage[] }>(
    `/sessions/${encodeURIComponent(sessionId)}/messages`,
  )
  return convertSuperKingMessages(data.messages)
}

// Polling support: get raw messages (with stopReason) + convert + check completion.
// Used on native where SSE (XHR streaming) is unreliable - RN's XMLHttpRequest
// does not update responseText during chunked streaming on Android.
export async function getMessagesRaw(sessionId: string): Promise<SuperKingMessage[]> {
  const data = await requestJson<{ messages: SuperKingMessage[] }>(
    `/sessions/${encodeURIComponent(sessionId)}/messages`,
  )
  return data.messages
}

export function convertMessages(raw: SuperKingMessage[]): Message[] {
  return convertSuperKingMessages(raw)
}

export function isLastAssistantComplete(raw: SuperKingMessage[]): boolean {
  for (let i = raw.length - 1; i >= 0; i--) {
    const m = raw[i]
    if (m.role === 'assistant') return !!m.stopReason
    if (m.role === 'user') break
  }
  return false
}

export async function sendPrompt(sessionId: string, payload: PromptPayload): Promise<void> {
  const body: Record<string, unknown> = { message: payload.message }
  if (payload.images && payload.images.length > 0) {
    body.images = payload.images
  }
  await requestJson<{ accepted: boolean }>(
    `/sessions/${encodeURIComponent(sessionId)}/prompt`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
    { timeoutMs: null },
  )
}

export async function abortSession(sessionId: string): Promise<void> {
  await requestJson<{ ok: true }>(`/sessions/${encodeURIComponent(sessionId)}/abort`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

// ---------------------------------------------------------------------------
// SSE event subscription
// ---------------------------------------------------------------------------

export type AgentEvent =
  | { type: 'connected'; sessionId: string }
  | { type: 'agent_start' }
  | { type: 'thinking_start' }
  | { type: 'thinking_delta'; delta: string }
  | { type: 'thinking_end'; content: string }
  | { type: 'assistant_delta'; delta: string }
  | { type: 'assistant_message_end' }
  | { type: 'tool_start'; toolCallId: string; toolName: string; args: unknown }
  | { type: 'tool_update'; toolCallId: string; toolName: string; partialResult: unknown }
  | { type: 'tool_end'; toolCallId: string; toolName: string; result: unknown; isError: boolean }
  | { type: 'permission_requested'; request: PermissionRequest }
  | { type: 'permission_resolved'; permissionId: string; approved: boolean }
  | { type: 'question'; question: QuestionInfo }
  | { type: 'question_resolved'; questionId: string; answer?: string }
  | { type: 'agent_end' }
  | { type: 'error'; message: string }

function truncateForUi(value: unknown, limit: number): unknown {
  if (typeof value !== 'string') return value
  if (value.length <= limit) return value
  return value.slice(0, limit) + `\n…（已省略 ${value.length - limit} 字符）`
}

function normalizeContent(content: unknown): SuperKingContent[] {
  if (Array.isArray(content)) return content as SuperKingContent[]
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  if (content && typeof content === 'object') return [content as SuperKingContent]
  return []
}

function extractTextAndThinking(
  content: unknown,
): { text: string; thinking: string } {
  const normalized = normalizeContent(content)
  let text = ''
  let thinking = ''
  for (const c of normalized) {
    if (c.type === 'text') text += c.text
    if (c.type === 'thinking') thinking += c.thinking
  }
  return { text, thinking }
}

export function connectSessionEvents(
  sessionId: string,
  onEvent: (event: AgentEvent) => void,
): { close: () => void } {
  const base = getApiBase()
  const es = new SSEEventSource(`${base}/sessions/${encodeURIComponent(sessionId)}/events`)

  const state = {
    inTurn: false,
    assistantText: '',
    assistantThinking: '',
    thinkingOpen: false,
    anyEventReceived: false,
    emittedToolIds: new Set<string>(),
  }

  function reset() {
    state.assistantText = ''
    state.assistantThinking = ''
    state.thinkingOpen = false
    state.emittedToolIds.clear()
  }

  function ensureTurnStarted() {
    if (!state.inTurn) {
      state.inTurn = true
      reset()
      onEvent({ type: 'agent_start' })
    }
  }

  function emitTextDelta(delta: string) {
    if (!delta) return
    state.assistantText += delta
    onEvent({ type: 'assistant_delta', delta })
  }

  function emitThinkingDelta(delta: string) {
    if (!delta) return
    if (!state.thinkingOpen) {
      state.thinkingOpen = true
      onEvent({ type: 'thinking_start' })
    }
    state.assistantThinking += delta
    onEvent({ type: 'thinking_delta', delta })
  }

  function closeThinking() {
    if (state.thinkingOpen) {
      onEvent({ type: 'thinking_end', content: state.assistantThinking })
      state.thinkingOpen = false
    }
  }

  function endTurn() {
    closeThinking()
    reset()
    state.inTurn = false
    onEvent({ type: 'agent_end' })
  }

  function markConnectedOnce() {
    if (state.anyEventReceived) return
    state.anyEventReceived = true
    onEvent({ type: 'connected', sessionId })
  }

  function emitToolStart(toolCallId: string, toolName: string, args: unknown) {
    if (!toolCallId || state.emittedToolIds.has(toolCallId)) return
    state.emittedToolIds.add(toolCallId)
    onEvent({ type: 'tool_start', toolCallId, toolName, args })
  }

  es.addEventListener('open', () => {
    onEvent({ type: 'connected', sessionId })
  })

  es.addEventListener('message', (event: { data: string | null }) => {
    markConnectedOnce()
    if (event.data == null) return
    let data: any
    try {
      data = JSON.parse(event.data)
    } catch {
      return
    }

    const eventType = data?.type as string | undefined
    if (!eventType) return

    switch (eventType) {
      case 'message_start': {
        const message = data.message as SuperKingMessage | undefined
        if (!message || message.role !== 'assistant') return
        ensureTurnStarted()
        const content = message.content ?? []
        const { text, thinking } = extractTextAndThinking(content)
        state.assistantText = text
        state.assistantThinking = thinking
        if (thinking) {
          state.thinkingOpen = true
          onEvent({ type: 'thinking_start' })
          onEvent({ type: 'thinking_delta', delta: thinking })
        }
        if (text) onEvent({ type: 'assistant_delta', delta: text })
        for (const c of normalizeContent(content)) {
          if (c.type === 'toolCall') {
            emitToolStart(c.id, c.name, c.arguments)
          }
        }
        break
      }
      case 'message_update': {
        const assistantEvent = data.assistantMessageEvent as
          | {
              type: string
              delta?: string
              content?: string
              partial?: SuperKingMessage
            }
          | undefined
        if (!assistantEvent) return
        ensureTurnStarted()

        switch (assistantEvent.type) {
          case 'thinking_start':
            state.thinkingOpen = true
            onEvent({ type: 'thinking_start' })
            break
          case 'thinking_delta':
            if (typeof assistantEvent.delta === 'string') {
              emitThinkingDelta(assistantEvent.delta)
            }
            break
          case 'thinking_end':
            if (typeof assistantEvent.content === 'string') {
              const delta = assistantEvent.content.slice(state.assistantThinking.length)
              if (delta) emitThinkingDelta(delta)
            }
            closeThinking()
            break
          case 'text_start':
            break
          case 'text_delta':
            if (typeof assistantEvent.delta === 'string') {
              const current = state.assistantText
              const delta = assistantEvent.delta
              if (current === delta) {
                // complete duplicate, skip
              } else if (delta.startsWith(current) && current.length > 0) {
                const actualDelta = delta.slice(current.length)
                if (actualDelta) emitTextDelta(actualDelta)
              } else {
                emitTextDelta(delta)
              }
            }
            break
          case 'text_end':
            if (typeof assistantEvent.content === 'string') {
              const delta = assistantEvent.content.slice(state.assistantText.length)
              if (delta) emitTextDelta(delta)
            }
            break
          default:
            if (assistantEvent.partial) {
              const { text, thinking } = extractTextAndThinking(
                assistantEvent.partial.content ?? [],
              )
              const textDelta = text.slice(state.assistantText.length)
              const thinkingDelta = thinking.slice(state.assistantThinking.length)
              if (textDelta) emitTextDelta(textDelta)
              if (thinkingDelta) emitThinkingDelta(thinkingDelta)
            }
        }
        break
      }
      case 'tool_execution_start':
        ensureTurnStarted()
        emitToolStart(data.toolCallId, data.toolName, data.args)
        break
      case 'tool_execution_update':
        onEvent({
          type: 'tool_update',
          toolCallId: data.toolCallId,
          toolName: data.toolName,
          partialResult: truncateForUi(data.partialResult, 2000),
        })
        break
      case 'tool_execution_end':
        onEvent({
          type: 'tool_end',
          toolCallId: data.toolCallId,
          toolName: data.toolName,
          result: truncateForUi(data.result, 200_000),
          isError: data.isError,
        })
        break
      case 'message_end': {
        const message = data.message as SuperKingMessage | undefined
        if (!message || message.role === 'toolResult') return
        onEvent({ type: 'assistant_message_end' })
        break
      }
      case 'turn_end': {
        const message = data.message as SuperKingMessage | undefined
        if (message && message.role === 'assistant') {
          const { text, thinking } = extractTextAndThinking(message.content ?? [])
          const textDelta = text.slice(state.assistantText.length)
          const thinkingDelta = thinking.slice(state.assistantThinking.length)
          if (textDelta) emitTextDelta(textDelta)
          if (thinkingDelta) {
            if (!state.thinkingOpen && thinking) {
              state.thinkingOpen = true
              onEvent({ type: 'thinking_start' })
            }
            emitThinkingDelta(thinkingDelta)
          }
        }
        endTurn()
        break
      }
      case 'agent_end':
        if (state.inTurn) {
          endTurn()
        }
        break
      default:
        // ignore unknown event types (ping, pong, extension_ui_request, etc.)
    }
  })

  es.addEventListener('error', (event: { data: string | null }) => {
    const detail = event.data || ''
    onEvent({ type: 'error', message: detail ? `事件连接错误：${detail}` : '与服务器的事件连接已断开' })
  })

  return {
    close: () => {
      try {
        es.close()
      } catch {
        // ignore
      }
    },
  }
}

// ---------------------------------------------------------------------------
// Message conversion (backend SuperKingMessage[] -> app Message[])
// ---------------------------------------------------------------------------

function generateMessageId(timestamp?: number): string {
  if (timestamp === undefined) return 'm' + Date.now()
  return 'm' + timestamp
}

function convertSuperKingMessages(messages: SuperKingMessage[]): Message[] {
  const result: Message[] = []

  function findLastAssistant(): Message | null {
    for (let i = result.length - 1; i >= 0; i--) {
      if (result[i].role === 'assistant') return result[i]
    }
    return null
  }

  function extractText(content: unknown): string {
    return normalizeContent(content)
      .filter((c): c is { type: 'text'; text: string } => c.type === 'text')
      .map((c) => c.text)
      .join('')
  }

  for (const msg of messages) {
    if (msg.role === 'toolResult') {
      const assistant = findLastAssistant()
      if (assistant && assistant.toolCalls) {
        const tc = assistant.toolCalls.find((t) => t.id === msg.toolCallId)
        if (tc) {
          tc.status = msg.isError ? 'error' : 'done'
          tc.result = extractText(msg.content)
        }
      }
      continue
    }

    const appMsg: Message = {
      id: generateMessageId(msg.timestamp),
      role: msg.role,
      content: '',
      timestamp: new Date(msg.timestamp).toISOString(),
      thinkingContent: '',
      thinkingDurationMs: 0,
      toolCalls: [],
    }

    for (const c of normalizeContent(msg.content)) {
      if (c.type === 'text') appMsg.content += c.text
      if (c.type === 'thinking') appMsg.thinkingContent += c.thinking
      if (c.type === 'toolCall') {
        appMsg.toolCalls!.push({
          id: c.id,
          name: c.name,
          status: 'running',
          args: c.arguments,
        })
      }
      const ci = c as unknown as Record<string, unknown>
      if ((!ci.type || ci.type === 'image') && ci.mimeType && ci.data) {
        if (!appMsg.attachments) appMsg.attachments = []
        const mimeType = ci.mimeType as string
        const name = (ci.name as string) ?? `file-${appMsg.attachments.length + 1}`
        const isImage = mimeType.startsWith('image/')
        const ext = name.split('.').pop()?.toLowerCase() ?? ''
        const type: MessageAttachment['type'] = isImage ? 'image'
          : ext === 'pdf' ? 'pdf'
          : ['doc', 'docx'].includes(ext) ? 'document'
          : ['ppt', 'pptx'].includes(ext) ? 'presentation'
          : ['xls', 'xlsx', 'csv'].includes(ext) ? 'spreadsheet'
          : ['txt', 'md', 'log', 'rtf'].includes(ext) ? 'text'
          : 'file'
        appMsg.attachments.push({
          id: msg.timestamp * 100 + appMsg.attachments.length,
          name,
          url: isImage ? `data:${mimeType};base64,${ci.data}` : '',
          type,
        })
      }
    }

    result.push(appMsg)
  }

  return result
}

// ---------------------------------------------------------------------------
// Models & Config
// ---------------------------------------------------------------------------

interface V80Model {
  provider: string
  id: string
  name?: string
  reasoning?: boolean
  input?: string[]
  contextWindow?: number
  maxTokens?: number
}

export async function listModels(): Promise<ModelProvider[]> {
  const data = await requestJson<{ models: V80Model[] }>('/models')
  const byProvider = new Map<string, V80Model[]>()
  for (const m of data.models) {
    const arr = byProvider.get(m.provider) ?? []
    arr.push(m)
    byProvider.set(m.provider, arr)
  }
  return Array.from(byProvider.entries()).map(([providerId, models]) => ({
    id: providerId,
    name: providerId,
    models: models.map((m) => ({
      id: m.id,
      name: m.name || m.id,
      reasoning: m.reasoning ?? false,
      input: m.input ?? ['text'],
      contextWindow: m.contextWindow ?? 0,
      maxTokens: m.maxTokens ?? 0,
    })),
  }))
}

export async function getConfig(): Promise<ConfigInfo> {
  return requestJson<ConfigInfo>('/config')
}

export async function switchModel(
  _sessionId: string,
  _provider: string,
  _modelId: string,
): Promise<void> {
  throw new Error('切换模型在 v0.80 后端中暂不支持')
}

// ---------------------------------------------------------------------------
// Skills (stub - unsupported in v0.80)
// ---------------------------------------------------------------------------

export async function listSkills(_cwd?: string): Promise<SkillInfo[]> {
  return []
}

// ---------------------------------------------------------------------------
// Permissions & Questions (stub - unsupported in v0.80)
// ---------------------------------------------------------------------------

export async function resolvePermission(
  _sessionId: string,
  _permissionId: string,
  _approved: boolean,
): Promise<void> {
  throw new Error('权限处理在 v0.80 后端中暂不支持')
}

export async function answerQuestion(
  _questionId: string,
  _answers: string[][],
): Promise<void> {
  throw new Error('问题处理在 v0.80 后端中暂不支持')
}

// ---------------------------------------------------------------------------
// Health / connection test
// ---------------------------------------------------------------------------

export async function testConnection(_serverUrl: string, _password: string): Promise<boolean> {
  try {
    await requestJson<{ status: string }>('/health', { method: 'GET' }, { timeoutMs: 10000 })
    return true
  } catch {
    return false
  }
}
