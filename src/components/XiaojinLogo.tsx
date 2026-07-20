import React from 'react'
import { Image, StyleSheet, useColorScheme } from 'react-native'
import { useChatStore } from '../store/chatStore'

const lightLogo = require('../../assets/xiaojin-light.gif')
const darkLogo = require('../../assets/xiaojin-dark.gif')

interface Props {
  size?: number
}

export function XiaojinLogo({ size = 48 }: Props) {
  const systemScheme = useColorScheme()
  const isDark = useChatStore((s) => s.isDark)
  const dark = isDark || systemScheme === 'dark'
  return (
    <Image
      source={dark ? darkLogo : lightLogo}
      style={{ width: size, height: size, borderRadius: 16 }}
      resizeMode="contain"
    />
  )
}
