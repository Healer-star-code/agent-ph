import React, { useState, useRef, useEffect } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, LayoutAnimation, Platform, UIManager,
  Animated, Easing,
} from 'react-native'
import type { ToolCall } from '../types'
import { ToolCard } from './ToolCard'

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

interface ThinkingPanelProps {
  content: string
  isThinking: boolean
  toolCalls?: ToolCall[]
}

function formatDuration(ms: number): string {
  if (ms <= 0) return ''
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}秒`
  const minutes = Math.floor(seconds / 60)
  const remaining = seconds % 60
  return remaining > 0 ? `${minutes}分${remaining}秒` : `${minutes}分钟`
}

export function ThinkingPanel({ content, isThinking, toolCalls }: ThinkingPanelProps) {
  const [expanded, setExpanded] = useState(isThinking)
  const [duration, setDuration] = useState(0)
  const startTimeRef = useRef<number | null>(null)
  const userToggledRef = useRef(false)
  const spinAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!isThinking) return
    spinAnim.setValue(0)
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    )
    loop.start()
    return () => loop.stop()
  }, [isThinking, spinAnim])

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  })

  useEffect(() => {
    if (isThinking) {
      if (startTimeRef.current === null) {
        startTimeRef.current = Date.now()
      }
      if (!userToggledRef.current) {
        LayoutAnimation.easeInEaseOut()
        setExpanded(true)
      }
    } else {
      if (startTimeRef.current !== null) {
        setDuration(Date.now() - startTimeRef.current)
        startTimeRef.current = null
      }
      if (!userToggledRef.current) {
        LayoutAnimation.easeInEaseOut()
        setExpanded(false)
      }
    }
  }, [isThinking])

  function handleToggle() {
    userToggledRef.current = true
    LayoutAnimation.easeInEaseOut()
    setExpanded((v) => !v)
  }

  const hasTools = toolCalls && toolCalls.length > 0

  let summary: string
  if (isThinking) {
    summary = '思考中...'
  } else {
    const dur = formatDuration(duration)
    summary = dur ? `已思考 ${dur}` : '已思考'
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={handleToggle}
        activeOpacity={0.7}
      >
        {isThinking ? (
          <Animated.View style={[styles.spinner, { transform: [{ rotate: spin }] }]} />
        ) : (
          <View style={styles.dot} />
        )}
        <Text style={styles.summary}>{summary}</Text>
        {hasTools && (
          <Text style={styles.toolCount}>{toolCalls!.length} 个工具调用</Text>
        )}
        <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
      </TouchableOpacity>
      {expanded && (
        <View style={styles.content}>
          {content ? (
            <Text style={styles.text}>{content}</Text>
          ) : null}
          {hasTools && (
            <View style={styles.toolList}>
              {toolCalls!.map((tc) => (
                <ToolCard key={tc.id} tool={tc} />
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#fafafa',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    gap: 8,
  },
  spinner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#3354d6',
    borderTopColor: 'transparent',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#a1a1aa',
  },
  summary: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#71717a',
  },
  toolCount: {
    fontSize: 11,
    color: '#a1a1aa',
  },
  chevron: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  content: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  text: {
    fontSize: 13,
    lineHeight: 20,
    color: '#52525b',
    marginBottom: 4,
  },
  toolList: {
    marginTop: 4,
    gap: 4,
  },
})
