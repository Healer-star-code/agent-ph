import { create } from 'zustand'
import { Platform } from 'react-native'
import type { SessionInfo, Message, PermissionRequest, MessageAttachment } from '../types'
import * as api from '../api/piApi'

export interface ImageInput {
  name: string
  mimeType: string
  data: string
}

interface ChatState {
  sessions: SessionInfo[]
  currentSession: SessionInfo | null
  messages: Message[]
  loading: boolean
  streaming: boolean
  pendingPermissions: PermissionRequest[]
  isDark: boolean
  serverUrl: string
  password: string
  connected: boolean

  loadSessions: () => Promise<void>
  selectSession: (session: SessionInfo) => Promise<void>
  newSession: () => void
  deleteSession: (id: string) => Promise<void>
  renameSession: (id: string, name: string) => Promise<void>
  sendMessage: (content: string, images?: ImageInput[]) => Promise<void>
  stopGeneration: () => Promise<void>
  regenerateLastMessage: () => Promise<void>
  resolvePermission: (permissionId: string, approved: boolean) => Promise<void>
  toggleDark: () => void
  setServerUrl: (url: string) => void
  setPassword: (pw: string) => void
  testConnection: () => Promise<void>
}

let currentEventSource: { close: () => void } | null = null
let currentPoller: { stop: () => void } | null = null
let retryingAfterStaleSession = false

function closeEventSource() {
  if (currentEventSource) {
    currentEventSource.close()
    currentEventSource = null
  }
}

function stopPoller() {
  if (currentPoller) {
    currentPoller.stop()
    currentPoller = null
  }
}

function getAttachmentType(mimeType: string, name: string): MessageAttachment['type'] {
  if (mimeType.startsWith('image/')) return 'image'
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'pdf' || mimeType === 'application/pdf') return 'pdf'
  if (['doc', 'docx'].includes(ext)) return 'document'
  if (['ppt', 'pptx'].includes(ext)) return 'presentation'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'spreadsheet'
  if (['txt', 'md', 'log', 'rtf'].includes(ext)) return 'text'
  return 'file'
}

export const useChatStore = create<ChatState>((set, get) => {
  function subscribeToSession(sessionId: string, assistantMsgId: string, onDone?: () => void) {
    const updateAssistant = (updater: (m: Message) => Message) => {
      set((s) => ({
        messages: s.messages.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
      }))
    }

    closeEventSource()
    currentEventSource = api.connectSessionEvents(sessionId, (event) => {
      switch (event.type) {
        case 'thinking_start':
          updateAssistant((m) => ({ ...m, thinkingContent: '' }))
          break
        case 'thinking_delta':
          updateAssistant((m) => ({
            ...m,
            thinkingContent: (m.thinkingContent || '') + event.delta,
          }))
          break
        case 'assistant_delta':
          updateAssistant((m) => ({
            ...m,
            content: m.content + event.delta,
          }))
          break
        case 'tool_start':
          updateAssistant((m) => ({
            ...m,
            toolCalls: [
              ...(m.toolCalls || []),
              {
                id: event.toolCallId,
                name: event.toolName,
                status: 'running',
                args: event.args,
              },
            ],
          }))
          break
        case 'tool_update':
          updateAssistant((m) => ({
            ...m,
            toolCalls: (m.toolCalls || []).map((tc) =>
              tc.id === event.toolCallId
                ? { ...tc, partialResult: event.partialResult }
                : tc
            ),
          }))
          break
        case 'tool_end':
          updateAssistant((m) => ({
            ...m,
            toolCalls: (m.toolCalls || []).map((tc) =>
              tc.id === event.toolCallId
                ? {
                    ...tc,
                    status: event.isError ? 'error' : 'done',
                    result: event.result,
                  }
                : tc
            ),
          }))
          break
        case 'permission_requested':
          set((s) => ({
            pendingPermissions: s.pendingPermissions.some(
              (p) => p.permissionId === event.request.permissionId
            )
              ? s.pendingPermissions
              : [...s.pendingPermissions, event.request],
          }))
          break
        case 'permission_resolved':
          set((s) => ({
            pendingPermissions: s.pendingPermissions.filter(
              (p) => p.permissionId !== event.permissionId
            ),
          }))
          break
        case 'agent_end':
          set({ streaming: false })
          closeEventSource()
          onDone?.()
          break
        case 'error':
          set((s) => ({
            streaming: false,
            messages: s.messages.map((m) =>
              m.id === assistantMsgId && !m.content
                ? { ...m, content: `连接已断开：${event.message || '未知错误'}` }
                : m
            ),
          }))
          closeEventSource()
          break
      }
    })
  }

  // Polling-based message retrieval for native. RN's XHR does not reliably
  // update responseText during chunked streaming, so SSE doesn't work on
  // Android. Polling GET /sessions/:id/messages every 1.5s is a reliable
  // fallback that uses regular fetch (which works on all platforms).
  function startPollingLoop(sessionId: string, assistantMsgId: string, onDone?: () => void) {
    let stopped = false
    let pollCount = 0
    let timer: ReturnType<typeof setTimeout> | null = null

    const updateAssistant = (m: Partial<Message>) => {
      set((s) => ({
        messages: s.messages.map((msg) =>
          msg.id === assistantMsgId ? { ...msg, ...m } : msg
        ),
      }))
    }

    const poll = async () => {
      if (stopped) return
      try {
        const raw = await api.getMessagesRaw(sessionId)
        const appMessages = api.convertMessages(raw)
        const lastAssistant = [...appMessages].reverse().find((m) => m.role === 'assistant')

        if (lastAssistant) {
          updateAssistant({
            content: lastAssistant.content,
            thinkingContent: lastAssistant.thinkingContent || '',
            toolCalls: lastAssistant.toolCalls || [],
          })
        }

        if (api.isLastAssistantComplete(raw) && lastAssistant && lastAssistant.content) {
          set({ streaming: false })
          currentPoller = null
          onDone?.()
          return
        }
      } catch {
        // network error - keep polling
      }

      pollCount++
      if (pollCount > 200) { // ~5 min timeout
        set({ streaming: false })
        currentPoller = null
        onDone?.()
        return
      }

      timer = setTimeout(poll, 1500)
    }

    timer = setTimeout(poll, 800)

    currentPoller = {
      stop: () => {
        stopped = true
        if (timer) clearTimeout(timer)
      },
    }
  }

  async function ensureSession(content: string): Promise<SessionInfo | null> {
    const { currentSession } = get()
    if (currentSession) return currentSession
    try {
      let session = await api.createSession()
      try {
        session = await api.renameSession(session.id, '新对话', session.cwd)
      } catch { /* best-effort */ }
      set((s) => ({
        currentSession: session,
        sessions: [session, ...s.sessions.filter((x) => x.id !== session.id)],
      }))
      return session
    } catch (err) {
      set({
        messages: [
          ...get().messages,
          {
            id: 'm' + Date.now(),
            role: 'assistant',
            content: `创建会话失败：${err instanceof Error ? err.message : '未知错误'}`,
            timestamp: new Date().toISOString(),
          },
        ],
      })
      return null
    }
  }

  function generateTitle(sessionId: string, fallbackTitle: string) {
    const applyTitle = (finalTitle: string) => {
      const clean = finalTitle.trim()
      if (!clean) return
      const cwd = get().sessions.find((s) => s.id === sessionId)?.cwd ?? ''
      api.renameSession(sessionId, clean, cwd).then(() => {
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === sessionId ? { ...sess, name: clean } : sess
          ),
          currentSession: s.currentSession?.id === sessionId
            ? { ...s.currentSession, name: clean }
            : s.currentSession,
        }))
      }).catch(() => { /* ignore */ })
    }

    // Always apply fallback immediately so the title isn't stuck as '新对话'
    applyTitle(fallbackTitle)

    // Use SSE for title generation on web or when the native SSE module
    // (OkHttp EventSource) is available. Fall back to truncated title only
    // on native without the module (old build).
    if (Platform.OS !== 'web' && !api.hasNativeSSE) {
      return
    }

    let title = ''
    let titleStarted = false
    // Use a local variable instead of the shared currentEventSource to avoid
    // conflicts with the main conversation's SSE connection.
    let titleEs: { close: () => void } | null = api.connectSessionEvents(sessionId, (event) => {
      // Ignore stale events from the previous prompt — only start accumulating
      // when we see assistant_delta that belongs to the title prompt.
      if (event.type === 'assistant_delta') {
        titleStarted = true
        title += event.delta
      }
      if (event.type === 'agent_end' && titleStarted) {
        if (titleEs) { titleEs.close(); titleEs = null }
        const clean = title.trim().replace(/["""'''\n。.!！?？]/g, '').slice(0, 20)
        if (clean) applyTitle(clean)
      }
      if (event.type === 'error' && titleStarted) {
        if (titleEs) { titleEs.close(); titleEs = null }
      }
    })

    // Give the SSE connection a moment to establish before sending the prompt
    setTimeout(() => {
      api.sendPrompt(sessionId, {
        message: '请用10个字以内为以上对话取一个简短的标题，只输出标题文字，不要标点符号和解释。',
      }).catch(() => {
        if (titleEs) { titleEs.close(); titleEs = null }
      })
    }, 500)
  }

  return {
    sessions: [],
    currentSession: null,
    messages: [],
    loading: false,
    streaming: false,
    pendingPermissions: [],
    isDark: false,
    serverUrl: api.DEFAULT_API_BASE,
    password: '',
    connected: false,

    loadSessions: async () => {
      set({ loading: true })
      try {
        const sessions = await api.listSessions()
        set({ sessions, loading: false })
      } catch {
        set({ loading: false })
      }
    },

    selectSession: async (session: SessionInfo) => {
      closeEventSource()
      stopPoller()
      set({ loading: true, currentSession: session, messages: [] })
      try {
        const messages = await api.getMessages(session.id, session.cwd)
        set({ messages, loading: false })
      } catch {
        // Session no longer exists on the server (e.g. server restarted without
        // persistence). Drop it so the next sendMessage creates a fresh one.
        set({ loading: false, currentSession: null, messages: [] })
      }
    },

    newSession: () => {
      closeEventSource()
      stopPoller()
      set({
        currentSession: null,
        messages: [],
        pendingPermissions: [],
        streaming: false,
      })
    },

    deleteSession: async (id: string) => {
      await api.deleteSession(id)
      const { sessions, currentSession } = get()
      if (currentSession?.id === id) {
        closeEventSource()
        stopPoller()
      }
      set({
        sessions: sessions.filter((s) => s.id !== id),
        currentSession: currentSession?.id === id ? null : currentSession,
        messages: currentSession?.id === id ? [] : get().messages,
        streaming: currentSession?.id === id ? false : get().streaming,
      })
    },

    renameSession: async (id: string, name: string) => {
      const { sessions, currentSession } = get()
      const session = sessions.find((s) => s.id === id)
      const cwd = session?.cwd ?? ''
      await api.renameSession(id, name, cwd)
      const updated: SessionInfo = { ...(session ?? { id, cwd, created: '', modified: '', firstMessage: '', messageCount: 0 }), name }
      set({
        sessions: sessions.map((s) => (s.id === id ? updated : s)),
        currentSession: currentSession?.id === id ? updated : currentSession,
      })
    },

    sendMessage: async (content: string, images?: ImageInput[]) => {
      const wasNewSession = !get().currentSession
      const session = await ensureSession(content)
      if (!session) return

      const now = Date.now()
      const attachments: MessageAttachment[] | undefined = images?.length
        ? images.map((img, i) => ({
            id: now * 100 + i,
            name: img.name,
            url: img.mimeType.startsWith('image/') ? `data:${img.mimeType};base64,${img.data}` : '',
            type: getAttachmentType(img.mimeType, img.name),
          }))
        : undefined

      const userMsg: Message = {
        id: 'm' + now,
        role: 'user',
        content,
        timestamp: new Date(now).toISOString(),
        attachments,
      }
      const assistantMsg: Message = {
        id: 'm' + (now + 1),
        role: 'assistant',
        content: '',
        thinkingContent: '',
        toolCalls: [],
        timestamp: new Date(now).toISOString(),
      }

      set((s) => ({
        messages: [...s.messages, userMsg, assistantMsg],
        streaming: true,
        sessions: s.sessions.map((sess) =>
          sess.id === session.id
            ? { ...sess, modified: new Date(now).toISOString() }
            : sess
        ),
      }))

      const fallbackTitle = content.trim().replace(/\s+/g, ' ').slice(0, 15) || '新对话'
      const onDone = wasNewSession
        ? () => generateTitle(session.id, fallbackTitle)
        : undefined

      if (Platform.OS !== 'web' && !api.hasNativeSSE) {
        // Native without SSE module: use polling fallback
        stopPoller()
        startPollingLoop(session.id, assistantMsg.id, onDone)
      } else {
        // Web or native with OkHttp SSE module: use true streaming
        subscribeToSession(session.id, assistantMsg.id, onDone)
      }

      try {
        await api.sendPrompt(session.id, { message: content, images })
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : '未知错误'
        if (/not found/i.test(errMsg) && !retryingAfterStaleSession) {
          // Server lost the session (restart/eviction). Reset and retry once
          // with a fresh session so the user doesn't see a hard failure.
          retryingAfterStaleSession = true
          closeEventSource()
          stopPoller()
          set((s) => ({
            currentSession: null,
            streaming: false,
            messages: s.messages.slice(0, -2),
          }))
          try {
            return await get().sendMessage(content, images)
          } finally {
            retryingAfterStaleSession = false
          }
        }
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === assistantMsg.id
              ? { ...m, content: m.content || `发送失败：${errMsg}` }
              : m
          ),
          streaming: false,
        }))
        closeEventSource()
        stopPoller()
      }
    },

    stopGeneration: async () => {
      const { currentSession } = get()
      closeEventSource()
      stopPoller()
      set({ streaming: false })
      if (currentSession) {
        try { await api.abortSession(currentSession.id) } catch { /* ignore */ }
      }
    },

    regenerateLastMessage: async () => {
      const { currentSession, messages, streaming } = get()
      if (streaming || !currentSession) return

      const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user')
      if (lastUserIdx < 0) return
      const lastUser = messages[messages.length - 1 - lastUserIdx]
      const content = lastUser.content

      const imageAtts = lastUser.attachments?.filter((a) => a.type === 'image') ?? []
      const images: ImageInput[] | undefined = imageAtts.length > 0
        ? imageAtts.map((a) => ({ name: a.name, mimeType: 'image/jpeg', data: a.url.split(',')[1] || '' }))
        : undefined

      const now = Date.now()
      const assistantMsg: Message = {
        id: 'm' + now,
        role: 'assistant',
        content: '',
        thinkingContent: '',
        toolCalls: [],
        timestamp: new Date(now).toISOString(),
      }

      const cutIdx = messages.length - lastUserIdx
      set((s) => ({
        messages: [...s.messages.slice(0, cutIdx), assistantMsg],
        streaming: true,
      }))

      if (Platform.OS !== 'web' && !api.hasNativeSSE) {
        stopPoller()
        startPollingLoop(currentSession.id, assistantMsg.id)
      } else {
        subscribeToSession(currentSession.id, assistantMsg.id)
      }

      try {
        await api.sendPrompt(currentSession.id, { message: content, images })
      } catch (err) {
        set((s) => ({
          messages: s.messages.map((m) =>
            m.id === assistantMsg.id
              ? { ...m, content: m.content || `重新生成失败：${err instanceof Error ? err.message : '未知错误'}` }
              : m
          ),
          streaming: false,
        }))
        closeEventSource()
        stopPoller()
      }
    },

    resolvePermission: async (permissionId: string, approved: boolean) => {
      const { currentSession } = get()
      if (!currentSession) return
      await api.resolvePermission(currentSession.id, permissionId, approved)
      set((s) => ({
        pendingPermissions: s.pendingPermissions.filter((p) => p.permissionId !== permissionId),
      }))
    },

    toggleDark: () => set((s) => ({ isDark: !s.isDark })),

    setServerUrl: (url: string) => {
      api.setApiBase(url)
      set({ serverUrl: url })
    },

    setPassword: (pw: string) => set({ password: pw }),

    testConnection: async () => {
      set({ connected: false })
      api.setApiBase(get().serverUrl)
      try {
        const ok = await api.testConnection(get().serverUrl, get().password)
        set({ connected: ok })
      } catch {
        set({ connected: false })
      }
    },
  }
})
