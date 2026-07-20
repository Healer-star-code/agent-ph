import React, { useState } from 'react'
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet,
} from 'react-native'
import * as Clipboard from 'expo-clipboard'

interface CodeBlockProps {
  code: string
  lang?: string
}

export function CodeBlock({ code, lang }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await Clipboard.setStringAsync(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.lang}>{lang || 'text'}</Text>
        <TouchableOpacity onPress={handleCopy} style={styles.copyBtn} activeOpacity={0.7}>
          <Text style={styles.copyText}>{copied ? '✓ 已复制' : '复制'}</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
        <Text style={styles.code}>{code}</Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#1e1e2e',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  lang: {
    fontSize: 12,
    color: '#a1a1aa',
    fontFamily: 'monospace',
  },
  copyBtn: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
  copyText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  scroll: {
    padding: 14,
  },
  code: {
    fontSize: 13,
    lineHeight: 20,
    color: '#cdd6f4',
    fontFamily: 'monospace',
  },
})
