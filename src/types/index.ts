// Type definitions shared across the app
// Mirrors the Web version's piApi.ts types

export interface SessionInfo {
  id: string
  cwd: string
  name?: string
  created: string
  modified: string
  firstMessage: string
  messageCount: number
  active?: boolean
  model?: { provider: string; modelId: string } | null
  cost?: number
  tokens?: { input: number; output: number; total: number }
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp?: string
  thinkingContent?: string
  thinkingDurationMs?: number
  toolCalls?: ToolCall[]
  artifacts?: ArtifactInfo[]
  attachments?: MessageAttachment[]
}

export interface ToolCall {
  id: string
  name: string
  status: 'running' | 'done' | 'error' | 'waiting_permission'
  args?: unknown
  result?: unknown
  partialResult?: unknown
  permissionId?: string
}

export interface ArtifactInfo {
  id: string
  sessionId: string
  name: string
  path: string
  mimeType: string
  size: number
  kind: 'word' | 'presentation' | 'spreadsheet' | 'pdf' | 'image' | 'text' | 'file'
  timeCreated: number
  source?: 'backend' | 'local-scan'
}

export interface MessageAttachment {
  id: number
  name: string
  url: string
  type: 'image' | 'pdf' | 'document' | 'presentation' | 'spreadsheet' | 'text' | 'file'
  localPath?: string
}

export interface PermissionRequest {
  permissionId: string
  sessionId: string
  kind: string
  message: string
  options?: unknown
  diff?: unknown
}

export interface QuestionInfo {
  questionId: string
  sessionId: string
  questions: { label: string; value?: string }[][]
}

export interface ModelProvider {
  id: string
  name: string
  models: {
    id: string
    name: string
    reasoning: boolean
    input: string[]
    contextWindow: number
    maxTokens: number
  }[]
}

export interface ConfigInfo {
  defaultModel: { id: string; provider: string; modelId?: string } | null
}

export interface SkillInfo {
  name: string
  description: string
  source: string
  enabled: boolean
}
