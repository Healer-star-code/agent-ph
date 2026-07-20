import React, { useState } from 'react'
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import type { Message } from '../types'
import { MarkdownText } from './MarkdownText'
import { ThinkingPanel } from './ThinkingPanel'
import { ToolCard } from './ToolCard'
import { CopyIcon, CheckIcon, RefreshIcon } from './Icons'

function formatTime(ts: string): string {
  try {
    const d = new Date(ts)
    return d.getHours().toString().padStart(2, '0') + ':' +
           d.getMinutes().toString().padStart(2, '0')
  } catch { return '' }
}

interface UserBubbleProps {
  message: Message
}

export function UserBubble({ message }: UserBubbleProps) {
  const hasAttachments = message.attachments && message.attachments.length > 0
  const hasText = message.content.trim().length > 0
  const imageAtts = message.attachments?.filter((a) => a.type === 'image') ?? []
  const docAtts = message.attachments?.filter((a) => a.type !== 'image') ?? []

  return (
    <View style={styles.userWrap}>
      <View style={styles.userBubble}>
        {imageAtts.length > 0 && (
          <View style={styles.imageGrid}>
            {imageAtts.map((att) => (
              <Image
                key={att.id}
                source={{ uri: att.url }}
                style={styles.userImage}
              />
            ))}
          </View>
        )}
        {docAtts.length > 0 && (
          <View style={styles.docGrid}>
            {docAtts.map((att) => (
              <View key={att.id} style={styles.docCard}>
                <Text style={styles.docIcon}>
                  {att.type === 'pdf' ? '📄' :
                   att.type === 'document' ? '📝' :
                   att.type === 'presentation' ? '📊' :
                   att.type === 'spreadsheet' ? '📈' :
                   att.type === 'text' ? '📃' : '📎'}
                </Text>
                <Text style={styles.docName} numberOfLines={1}>{att.name}</Text>
              </View>
            ))}
          </View>
        )}
        {hasText && (
          <Text style={styles.userText}>{message.content}</Text>
        )}
      </View>
      {message.timestamp && (
        <Text style={styles.userTime}>{formatTime(message.timestamp)}</Text>
      )}
    </View>
  )
}

interface AssistantMessageProps {
  message: Message
  isStreaming?: boolean
  showRegenerate?: boolean
  onRegenerate?: () => void
}

export function AssistantMessage({ message, isStreaming, showRegenerate, onRegenerate }: AssistantMessageProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await Clipboard.setStringAsync(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const hasContent = message.content.length > 0
  const showCursor = isStreaming && hasContent
  const hasThinking = !!message.thinkingContent
  const hasTools = !!(message.toolCalls && message.toolCalls.length > 0)
  const showThinkingPanel = hasThinking || hasTools

  return (
    <View style={styles.assistantWrap}>
      {showThinkingPanel ? (
        <ThinkingPanel
          content={message.thinkingContent || ''}
          isThinking={!!isStreaming}
          toolCalls={message.toolCalls}
        />
      ) : null}

      {hasContent ? (
        <View style={styles.contentWrap}>
          <MarkdownText content={message.content} />
          {showCursor && <Text style={styles.cursor}>▎</Text>}
        </View>
      ) : isStreaming ? (
        <Text style={styles.thinkingHint}>思考中...</Text>
      ) : null}

      {!isStreaming && hasContent && (
        <View style={styles.footer}>
          <TouchableOpacity onPress={handleCopy} style={styles.actionBtn} activeOpacity={0.7}>
            {copied ? <CheckIcon size={14} color="#16a34a" /> : <CopyIcon size={14} color="#a1a1aa" />}
            <Text style={[styles.actionBtnText, copied && { color: '#16a34a' }]}>
              {copied ? '已复制' : '复制'}
            </Text>
          </TouchableOpacity>
          {showRegenerate && onRegenerate && (
            <TouchableOpacity onPress={onRegenerate} style={styles.actionBtn} activeOpacity={0.7}>
              <RefreshIcon size={14} color="#a1a1aa" />
              <Text style={styles.actionBtnText}>重新生成</Text>
            </TouchableOpacity>
          )}
          {message.timestamp && (
            <Text style={styles.assistantTime}>{formatTime(message.timestamp)}</Text>
          )}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  userWrap: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
    marginBottom: 12,
    alignItems: 'flex-end',
  },
  userBubble: {
    backgroundColor: '#3354d6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomRightRadius: 4,
  },
  userText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#fff',
  },
  imageGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 6,
    marginBottom: 6,
  },
  userImage: {
    width: 120, height: 120, borderRadius: 10,
  },
  docGrid: {
    flexDirection: 'column', gap: 6,
    marginBottom: 6,
  },
  docCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
  },
  docIcon: {
    fontSize: 20,
  },
  docName: {
    fontSize: 13, color: '#fff', flex: 1,
  },
  userTime: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 4,
  },
  assistantWrap: {
    alignSelf: 'stretch',
    marginBottom: 16,
  },
  contentWrap: {
    width: '100%',
  },
  cursor: {
    fontSize: 16,
    color: '#3354d6',
    fontWeight: '700',
  },
  thinkingHint: {
    fontSize: 14,
    color: '#a1a1aa',
    fontStyle: 'italic',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  actionBtnText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  assistantTime: {
    fontSize: 11,
    color: '#a1a1aa',
  },
})
