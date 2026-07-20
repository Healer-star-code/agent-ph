import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import type { ToolCall } from '../types'

function fmtUnknown(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  return JSON.stringify(v, null, 2)
}

interface ToolCardProps {
  tool: ToolCall
}

export function ToolCard({ tool }: ToolCardProps) {
  const [expanded, setExpanded] = useState(false)
  const isDone = tool.status === 'done'
  const isRunning = tool.status === 'running'
  const isError = tool.status === 'error'

  return (
    <View style={[styles.card, expanded && styles.cardExpanded]}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
      >
        {/* Status indicator */}
        <View style={[styles.dot, isDone && styles.dotDone, isError && styles.dotError]} />
        <Text style={[styles.name, isDone && styles.nameDone, isError && styles.nameError]}>
          {tool.name}
        </Text>
        <Text style={styles.status}>
          {isRunning ? '运行中...' : isDone ? '已完成' : isError ? '失败' : '等待授权'}
        </Text>
        <Text style={styles.chevron}>{expanded ? '▾' : '▸'}</Text>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.detail}>
          <Text style={styles.detailLabel}>参数：</Text>
          <Text style={styles.detailValue}>
            {fmtUnknown(tool.args)}
          </Text>
          <Text style={[styles.detailLabel, { marginTop: 6 }]}>结果：</Text>
          <Text style={styles.detailValue}>
            {fmtUnknown(tool.result)}
          </Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    backgroundColor: '#f4f4f5',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e8e8eb',
    overflow: 'hidden',
  },
  cardExpanded: {},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  dot: {
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2, borderColor: '#3354d6',
    borderTopColor: 'transparent',
  },
  dotDone: {
    backgroundColor: '#10b981', borderWidth: 0,
  },
  dotError: {
    backgroundColor: '#ef4444', borderWidth: 0,
  },
  name: { fontSize: 13, fontWeight: '600', color: '#3354d6' },
  nameDone: { color: '#10b981' },
  nameError: { color: '#ef4444' },
  status: { fontSize: 11, color: '#a1a1aa', marginLeft: 'auto' },
  chevron: { fontSize: 12, color: '#a1a1aa' },
  detail: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: '#e8e8eb',
    paddingTop: 8,
  },
  detailLabel: { fontSize: 11, fontWeight: '600', color: '#52525b' },
  detailValue: {
    fontSize: 12, color: '#52525b',
    fontFamily: 'monospace', lineHeight: 18,
    marginTop: 2,
  },
})
