import React from 'react'
import { Svg, Path, Circle, Rect, Line, G, ClipPath, Defs, Use } from 'react-native-svg'
import { ColorValue } from 'react-native'

interface IconProps {
  size?: number
  color?: ColorValue
  strokeWidth?: number
}

const defaultColor = '#18181b'
const sw = 2

export function MenuIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Line x1="4" y1="7" x2="20" y2="7" />
      <Line x1="4" y1="12" x2="20" y2="12" />
      <Line x1="4" y1="17" x2="14" y2="17" />
    </Svg>
  )
}

export function CloseIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Line x1="6" y1="6" x2="18" y2="18" />
      <Line x1="18" y1="6" x2="6" y2="18" />
    </Svg>
  )
}

export function ChevronBackIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <PolylineIcon points="15,5 8,12 15,19" />
    </Svg>
  )
}

function PolylineIcon({ points }: { points: string }) {
  const [x1, y1, x2, y2, x3, y3] = points.split(/[,\s]+/).map(Number)
  return (
    <>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} />
      <Line x1={x2} y1={y2} x2={x3} y2={y3} />
    </>
  )
}

export function ChatbubblesIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 5h13a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
      <Path d="M9 10h7" />
      <Path d="M9 7.5h4" />
    </Svg>
  )
}

export function ChatbubbleIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
    </Svg>
  )
}

export function SendIcon({ size = 24, color = '#fff', strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Line x1="12" y1="19" x2="12" y2="5" />
      <PolylineIcon points="5,12 12,5 19,12" />
    </Svg>
  )
}

export function PlusCircleIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9" />
      <Line x1="12" y1="8" x2="12" y2="16" />
      <Line x1="8" y1="12" x2="16" y2="12" />
    </Svg>
  )
}

export function SettingsIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="12" cy="12" r="3" />
      <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
    </Svg>
  )
}

export function LogOutIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <Line x1="15" y1="12" x2="20" y2="12" />
      <PolylineIcon points="17,9 20,12 17,15" />
    </Svg>
  )
}

export function ListIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Line x1="4" y1="7" x2="20" y2="7" />
      <Line x1="4" y1="12" x2="20" y2="12" />
      <Line x1="4" y1="17" x2="20" y2="17" />
    </Svg>
  )
}

export function MicIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="9" y="3" width="6" height="11" rx="3" />
      <Path d="M5 11a7 7 0 0 0 14 0" />
      <Line x1="12" y1="18" x2="12" y2="21" />
    </Svg>
  )
}

export function MicFillIcon({ size = 24, color = '#ef4444' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="9" y="3" width="6" height="11" rx="3" fill={color} />
      <Path d="M5 11a7 7 0 0 0 14 0" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <Line x1="12" y1="18" x2="12" y2="21" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  )
}

export function StopIcon({ size = 24, color = '#fff' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Rect x="7" y="7" width="10" height="10" rx="2" />
    </Svg>
  )
}

export function TrashIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
      <Line x1="10" y1="11" x2="10" y2="17" />
      <Line x1="14" y1="11" x2="14" y2="17" />
    </Svg>
  )
}

export function EditIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14 4l6 6L8 22H2v-6L14 4z" />
      <Line x1="11" y1="7" x2="17" y2="13" />
    </Svg>
  )
}

export function PinIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2v6M9 8h6l-1 5 3 2v3H7v-3l3-2-1-5z" />
    </Svg>
  )
}

export function SearchIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx="11" cy="11" r="7" />
      <Line x1="16" y1="16" x2="21" y2="21" />
    </Svg>
  )
}

export function ChevronDownIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <PolylineIcon points="6,9 12,15 18,9" />
    </Svg>
  )
}

export function CopyIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="8" y="8" width="12" height="12" rx="2" />
      <Path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </Svg>
  )
}

export function RefreshIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-8-5" />
      <Path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 8 5" />
      <PolylineIcon points="21,3 21,8 16,8" />
      <PolylineIcon points="3,21 3,16 8,16" />
    </Svg>
  )
}

export function CheckIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <PolylineIcon points="5,12 10,17 19,7" />
    </Svg>
  )
}

export function DotsIcon({ size = 24, color = defaultColor }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Circle cx="5" cy="12" r="1.8" />
      <Circle cx="12" cy="12" r="1.8" />
      <Circle cx="19" cy="12" r="1.8" />
    </Svg>
  )
}

export function ImageIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="4" width="18" height="16" rx="2" />
      <Circle cx="9" cy="10" r="2" />
      <Path d="M3 17l5-5 4 4 3-3 6 6" />
    </Svg>
  )
}

export function FileIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z" />
      <Path d="M14 3v5h5" />
      <Line x1="9" y1="13" x2="15" y2="13" />
      <Line x1="9" y1="17" x2="13" y2="17" />
    </Svg>
  )
}

export function ArrowDownIcon({ size = 24, color = defaultColor, strokeWidth = sw }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Line x1="12" y1="5" x2="12" y2="19" />
      <PolylineIcon points="6,13 12,19 18,13" />
    </Svg>
  )
}
