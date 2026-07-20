import React from 'react'
import { View } from 'react-native'

interface Props { color?: string }

export function SendIcon({ color = '#fff' }: Props) {
  return (
    <View style={{
      width: 0, height: 0,
      borderTopWidth: 7,
      borderBottomWidth: 7,
      borderLeftWidth: 13,
      borderTopColor: 'transparent',
      borderBottomColor: 'transparent',
      borderLeftColor: color,
      marginLeft: 4,
    }} />
  )
}
