import { requireNativeModule, type EventSubscription } from 'expo-modules-core'

export type SseEvent = {
  data: string
  id?: string
  type?: string
}

export type SseErrorEvent = {
  message: string
  code: number
}

type SseNativeModuleType = {
  connect(url: string): Promise<void>
  close(): Promise<void>
  addListener(eventName: 'onOpen', listener: () => void): EventSubscription
  addListener(eventName: 'onMessage', listener: (event: SseEvent) => void): EventSubscription
  addListener(eventName: 'onError', listener: (event: SseErrorEvent) => void): EventSubscription
  addListener(eventName: 'onClose', listener: () => void): EventSubscription
}

export default requireNativeModule('SseNative') as SseNativeModuleType
