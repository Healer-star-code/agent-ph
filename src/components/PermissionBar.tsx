import React from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import type { PermissionRequest } from '../types'

interface PermissionBarProps {
  request: PermissionRequest
  onApprove: () => void
  onDeny: () => void
}

export function PermissionBar({ request, onApprove, onDeny }: PermissionBarProps) {
  return (
    <View style={styles.bar}>
      <Text style={styles.title}>📝 {request.message}</Text>
      <View style={styles.diffBox}>
        <Text style={styles.diffText} numberOfLines={3}>
          {typeof request.diff === 'string'
            ? request.diff
            : JSON.stringify(request.diff ?? {}, null, 2)}
        </Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.btnDeny} onPress={onDeny}>
          <Text style={styles.btnDenyText}>拒绝</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnApprove} onPress={onApprove}>
          <Text style={styles.btnApproveText}>允许</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: {
    marginTop: 8,
    padding: 12,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 10,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: '#92400e',
    marginBottom: 8,
  },
  diffBox: {
    backgroundColor: '#fef9e7',
    padding: 8,
    borderRadius: 4,
    marginBottom: 10,
  },
  diffText: {
    fontSize: 12,
    color: '#a16207',
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  btnApprove: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#3354d6',
    alignItems: 'center',
  },
  btnApproveText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  btnDeny: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  btnDenyText: { color: '#6b7280', fontSize: 14, fontWeight: '600' },
})
