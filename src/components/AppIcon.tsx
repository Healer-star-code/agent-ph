import React from 'react'
import { ColorValue } from 'react-native'
import {
  MenuIcon, CloseIcon, ChevronBackIcon, ChatbubblesIcon, ChatbubbleIcon,
  SendIcon as SvgSendIcon, PlusCircleIcon, SettingsIcon, LogOutIcon,
  ListIcon, MicIcon, SearchIcon, TrashIcon, EditIcon, PinIcon,
  ChevronDownIcon, CopyIcon, RefreshIcon, CheckIcon, DotsIcon,
  ImageIcon, FileIcon, ArrowDownIcon, StopIcon,
} from './Icons'

const ICON_MAP: Record<string, React.FC<{ size?: number; color?: ColorValue; strokeWidth?: number }>> = {
  menu: MenuIcon,
  close: CloseIcon,
  'chevron-back': ChevronBackIcon,
  chatbubbles: ChatbubblesIcon,
  chatbubble: ChatbubbleIcon,
  send: SvgSendIcon,
  attach: PlusCircleIcon,
  'plus-circle': PlusCircleIcon,
  settings: SettingsIcon,
  cube: PlusCircleIcon,
  'hardware-chip': SettingsIcon,
  'log-out': LogOutIcon,
  list: ListIcon,
  mic: MicIcon,
  search: SearchIcon,
  trash: TrashIcon,
  edit: EditIcon,
  pin: PinIcon,
  'chevron-down': ChevronDownIcon,
  copy: CopyIcon,
  refresh: RefreshIcon,
  check: CheckIcon,
  dots: DotsIcon,
  image: ImageIcon,
  file: FileIcon,
  'arrow-down': ArrowDownIcon,
  stop: StopIcon,
}

interface Props {
  name: keyof typeof ICON_MAP
  size?: number
  color?: ColorValue
  strokeWidth?: number
}

export function AppIcon({ name, size = 22, color = '#18181b', strokeWidth }: Props) {
  const Icon = ICON_MAP[name] ?? PlusCircleIcon
  return <Icon size={size} color={color} strokeWidth={strokeWidth} />
}
