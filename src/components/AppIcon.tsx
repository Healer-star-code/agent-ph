import React from 'react'
import { Text, ColorValue } from 'react-native'

const ICONS: Record<string, string> = {
  menu:       '☰',
  close:      '✕',
  'chevron-back': '‹',
  chatbubbles: '🗨',
  chatbubble: '💬',
  send:       '➤',
  attach:     '📎',
  settings:   '⚙',
  cube:       '⬡',
  'hardware-chip': '◇',
  'log-out':  '↪',
  list:       '☷',
  mic:        '🎤',
}

interface Props {
  name: keyof typeof ICONS
  size?: number
  color?: ColorValue
}

export function AppIcon({ name, size = 22, color = '#18181b' }: Props) {
  return (
    <Text style={{ fontSize: size * 0.8, lineHeight: size, color, textAlign: 'center' }}>
      {ICONS[name] ?? '•'}
    </Text>
  )
}
