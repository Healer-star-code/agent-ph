import React from 'react'
import { SvgSendIcon } from './Icons'

interface Props { color?: string; size?: number }

export function SendIcon({ color = '#fff', size = 22 }: Props) {
  return <SvgSendIcon size={size} color={color} />
}
