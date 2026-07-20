import React, { useRef, useEffect, useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, Image, Modal, ActivityIndicator,
  StyleSheet, FlatList, Platform, Pressable, Keyboard, Animated,
} from 'react-native'
import type { NativeSyntheticEvent, NativeScrollEvent } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as ImagePicker from 'expo-image-picker'
import * as DocumentPicker from 'expo-document-picker'
import * as FileSystem from 'expo-file-system'
import { Audio } from 'expo-av'
import * as XLSX from 'xlsx'
import mammoth from 'mammoth'
import { useChatStore, type ImageInput } from '../store/chatStore'
import { UserBubble, AssistantMessage } from '../components/ChatBubble'
import { PermissionBar } from '../components/PermissionBar'
import { AppIcon } from '../components/AppIcon'
import { SendIcon } from '../components/SendIcon'
import { PlusCircleIcon, MicIcon, MicFillIcon, StopIcon, ImageIcon, FileIcon, CloseIcon, ArrowDownIcon } from '../components/Icons'
import { XiaojinLogo } from '../components/XiaojinLogo'
import { getUploadUrl } from '../api/piApi'
import { parsePdf } from './parsePdf'
import type { Message } from '../types'

interface Props {
  onNavigate: (page: string) => void
}

interface FilePreview {
  name: string
  mimeType: string
  previewUrl: string
  uri?: string
}

async function readAsBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = await fetch(uri).then((r) => r.blob())
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve((reader.result as string).split(',')[1])
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  }
  return FileSystem.readAsStringAsync(uri, { encoding: 'base64' })
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

function fileIcon(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'pdf') return '📄'
  if (['doc', 'docx'].includes(ext)) return '📝'
  if (['ppt', 'pptx'].includes(ext)) return '📊'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return '📈'
  if (['txt', 'md', 'log', 'rtf'].includes(ext)) return '📃'
  return '📎'
}

export function ChatScreen({ onNavigate }: Props) {
  const {
    messages, currentSession, streaming,
    sendMessage, resolvePermission, pendingPermissions,
    stopGeneration, regenerateLastMessage,
  } = useChatStore()
  const [input, setInput] = useState('')
  const [filePreviews, setFilePreviews] = useState<FilePreview[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceMode, setVoiceMode] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingSecs, setRecordingSecs] = useState(0)
  const recordingRef = useRef<Audio.Recording | null>(null)
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const fileDataRef = useRef<string[]>([])
  const flatListRef = useRef<FlatList<Message>>(null)
  const inputRef = useRef<TextInput>(null)
  const recognitionRef = useRef<any>(null)
  const autoScrollRef = useRef(true)
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const insets = useSafeAreaInsets()
  const [keyboardHeight] = useState(() => new Animated.Value(0))
  const voiceSupported = typeof window !== 'undefined' &&
    !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)

  const lastContent = messages.length > 0
    ? messages[messages.length - 1].content +
      (messages[messages.length - 1].thinkingContent || '')
    : ''

  useEffect(() => {
    if (messages.length > 0 && autoScrollRef.current) {
      requestAnimationFrame(() => {
        flatListRef.current?.scrollToEnd({ animated: false })
      })
    }
  }, [messages.length, lastContent])

  useEffect(() => {
    if (Platform.OS === 'web') return
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'
    const showSub = Keyboard.addListener(showEvt, (e) => {
      Animated.timing(keyboardHeight, {
        toValue: Math.max(e.endCoordinates.height - insets.bottom + 6, 0),
        duration: Platform.OS === 'ios' ? 250 : 0,
        useNativeDriver: false,
      }).start()
    })
    const hideSub = Keyboard.addListener(hideEvt, () => {
      Animated.timing(keyboardHeight, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? 200 : 0,
        useNativeDriver: false,
      }).start()
    })
    return () => {
      showSub.remove()
      hideSub.remove()
    }
  }, [keyboardHeight, insets.bottom])

  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const distFromBottom = contentSize.height - contentOffset.y - layoutMeasurement.height
    const nearBottom = distFromBottom < 80
    autoScrollRef.current = nearBottom
    setShowScrollBottom(!nearBottom)
  }

  function scrollToBottom() {
    autoScrollRef.current = true
    setShowScrollBottom(false)
    flatListRef.current?.scrollToEnd({ animated: true })
  }

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop() } catch { /* ignore */ }
      }
    }
  }, [])

  function startListening() {
    if (!voiceSupported) return
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    const rec = new SR()
    rec.lang = 'zh-CN'
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (event: any) => {
      let text = ''
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0].transcript
      }
      setInput(text)
    }
    rec.onerror = () => { setListening(false) }
    rec.onend = () => { setListening(false) }
    rec.start()
    recognitionRef.current = rec
    setListening(true)
  }

  function stopListening() {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch { /* ignore */ }
    }
    setListening(false)
  }

  function toggleMic() {
    if (listening) {
      stopListening()
    } else {
      startListening()
    }
  }

  async function ensureMicPermission(): Promise<boolean> {
    const { status } = await Audio.requestPermissionsAsync()
    return status === 'granted'
  }

  async function startVoiceRecording() {
    if (recording) return
    const granted = await ensureMicPermission()
    if (!granted) {
      setUploadError('麦克风权限被拒绝，请在设置中开启')
      return
    }
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      })
      const rec = new Audio.Recording()
      await rec.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY)
      await rec.startAsync()
      recordingRef.current = rec
      setRecording(true)
      setRecordingSecs(0)
      recordingTimerRef.current = setInterval(() => {
        setRecordingSecs((s) => s + 1)
      }, 1000)
    } catch (e) {
      setUploadError(`录音启动失败: ${e instanceof Error ? e.message : '未知错误'}`)
    }
  }

  async function stopVoiceRecording(send: boolean) {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
    setRecording(false)
    const rec = recordingRef.current
    recordingRef.current = null
    if (!rec) return
    try {
      await rec.stopAndUnloadAsync()
      if (send) {
        const uri = rec.getURI()
        if (uri) {
          const data = await readAsBase64(uri)
          // Upload the audio file, then send as a voice message
          try {
            const blob = Platform.OS === 'web'
              ? await fetch(uri).then((r) => r.blob())
              : null
            const response = await fetch(getUploadUrl(), {
              method: 'POST',
              headers: { 'X-Filename': encodeURIComponent(`voice-${Date.now()}.m4a`), 'Content-Type': 'application/octet-stream' },
              body: blob || base64ToArrayBuffer(data),
            })
            if (response.ok) {
              const result = await response.json()
              await sendMessage(`[用户发送了语音消息，文件路径：${result.path}]\n请听这段语音并用中文回复。`)
            } else {
              setUploadError('语音上传失败')
            }
          } catch {
            setUploadError('语音发送失败，请重试')
          }
        }
      }
    } catch { /* ignore */ }
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false })
  }

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
      if (recordingRef.current) {
        try { recordingRef.current.stopAndUnloadAsync() } catch { /* ignore */ }
      }
    }
  }, [])

  async function handlePickImage() {
    setShowAttachMenu(false)
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
      base64: true,
    })
    if (result.canceled || !result.assets?.length) return
    setUploading(true)
    try {
      for (const a of result.assets) {
        const data = a.base64 || ''
        if (!data) continue
        fileDataRef.current.push(data)
        setFilePreviews((prev) => [...prev, {
          name: `image-${Date.now()}.jpg`,
          mimeType: 'image/jpeg',
          previewUrl: `data:image/jpeg;base64,${data}`,
        }])
      }
    } finally { setUploading(false) }
  }

  async function handlePickDocument() {
    setShowAttachMenu(false)
    setUploadError(null)
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    })
    if (result.canceled || !result.assets?.length) return
    setUploading(true)
    try {
      for (const asset of result.assets) {
        try {
          const data = await readAsBase64(asset.uri)
          fileDataRef.current.push(data)
          const mime = asset.mimeType || 'application/octet-stream'
          setFilePreviews((prev) => [...prev, {
            name: asset.name,
            mimeType: mime,
            previewUrl: mime.startsWith('image/') ? `data:${mime};base64,${data}` : '',
            uri: asset.uri,
          }])
        } catch (e) {
          setUploadError(`无法读取文件 ${asset.name}: ${e instanceof Error ? e.message : '未知错误'}`)
        }
      }
    } finally { setUploading(false) }
  }

  function removeFile(idx: number) {
    fileDataRef.current.splice(idx, 1)
    setFilePreviews((prev) => prev.filter((_, i) => i !== idx))
  }

  async function handleSend() {
    let text = input.trim()
    if (!text && filePreviews.length === 0) return

    setUploading(true)
    setUploadError(null)
    const images: ImageInput[] = []
    const textParts: string[] = []
    const fileNames: string[] = []

    for (let i = 0; i < filePreviews.length; i++) {
      const f = filePreviews[i]
      const data = fileDataRef.current[i]
      if (!data) continue

      if (f.mimeType.startsWith('image/')) {
        images.push({ name: f.name, mimeType: f.mimeType, data })
        continue
      }

      let uploaded = false
      // Try uploading via the upload server
      try {
        const body: BodyInit = f.uri
          ? await fetch(f.uri).then((r) => r.blob())
          : base64ToArrayBuffer(data)
        const response = await fetch(getUploadUrl(), {
          method: 'POST',
          headers: { 'X-Filename': encodeURIComponent(f.name), 'Content-Type': 'application/octet-stream' },
          body,
        })
        if (response.ok) {
          const result = await response.json()
          textParts.push(`[用户上传了文件：${f.name}，文件路径：${result.path}]\n请直接读取这个文件并用对应skill处理。`)
          uploaded = true
        }
      } catch {
        // Fall through to local parsing
      }

      if (!uploaded) {
        // Try local parsing as fallback
        try {
          const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
          if (ext === 'docx') {
            const result = await mammoth.extractRawText({ arrayBuffer: base64ToArrayBuffer(data) })
            textParts.push(`[文件：${f.name}]\n${result.value}`)
            uploaded = true
          } else if (ext === 'xlsx' || ext === 'xls') {
            const wb = XLSX.read(base64ToArrayBuffer(data), { type: 'array' })
            const sheetsText = wb.SheetNames.map((name: string) => `[工作表：${name}]\n${XLSX.utils.sheet_to_csv(wb.Sheets[name])}`).join('\n\n')
            textParts.push(`[文件：${f.name}]\n${sheetsText}`)
            uploaded = true
          } else if (ext === 'pdf') {
            const pdfText = await parsePdf(base64ToArrayBuffer(data))
            textParts.push(`[文件：${f.name}]\n${pdfText}`)
            uploaded = true
          }
        } catch {
          // Fall through to filename only
        }
      }

      if (!uploaded) {
        fileNames.push(f.name)
      }
    }

    setUploading(false)

    if (fileNames.length > 0) {
      textParts.push(`[用户上传了文件：${fileNames.join('、')}，但文件上传失败，请告知用户手动复制内容]`)
      setUploadError(`文件 ${fileNames.join('、')} 上传失败，请尝试复制内容到输入框`)
    }

    const finalText = [text, ...textParts].filter(Boolean).join('\n\n')
    const imgs = images.length > 0 ? images : undefined

    setInput('')
    setFilePreviews([])
    fileDataRef.current = []
    if (listening) stopListening()
    autoScrollRef.current = true
    setShowScrollBottom(false)
    await sendMessage(finalText || '请处理这个文件', imgs)
    requestAnimationFrame(() => {
      flatListRef.current?.scrollToEnd({ animated: false })
    })
  }

  function renderMessage({ item, index }: { item: Message; index: number }) {
    const isLastMessage = index === messages.length - 1
    const isStreamingThis = streaming && isLastMessage && item.role === 'assistant'

    if (item.role === 'user') {
      return <UserBubble key={item.id} message={item} />
    }
    return (
      <AssistantMessage
        key={item.id}
        message={item}
        isStreaming={isStreamingThis}
        showRegenerate={isLastMessage && !streaming}
        onRegenerate={regenerateLastMessage}
      />
    )
  }

  const hasInput = input.trim() || filePreviews.length > 0

  return (
    <Animated.View style={[styles.container, { paddingBottom: keyboardHeight }]}>
      <View style={styles.container}>
      {messages.length === 0 ? (
        <View style={styles.empty}>
          <XiaojinLogo size={56} />
          <Text style={styles.emptyTitle}>你好，我是超级小金</Text>
          <Text style={styles.emptyText}>给超级小金发消息，开始你的对话</Text>
          <View style={styles.emptyPrompts}>
            {['帮我写教案', '审查代码', '总结论文', '课程规划'].map((p) => (
              <TouchableOpacity key={p} style={styles.emptyPromptBtn} onPress={() => setInput(p)} activeOpacity={0.7}>
                <Text style={styles.emptyPromptText}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.listWrap}>
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            style={styles.messageList}
            contentContainerStyle={styles.messageListContent}
            keyboardShouldPersistTaps="handled"
            onScroll={handleScroll}
            scrollEventThrottle={100}
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={10}
            removeClippedSubviews={Platform.OS !== 'web'}
            onContentSizeChange={() => {
              if (autoScrollRef.current) {
                flatListRef.current?.scrollToEnd({ animated: false })
              }
            }}
          />
          {showScrollBottom && (
            <TouchableOpacity style={styles.scrollBottomBtn} onPress={scrollToBottom} activeOpacity={0.8}>
              <ArrowDownIcon size={16} color="#3354d6" />
              <Text style={styles.scrollBottomText}>回到底部</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {pendingPermissions.map((p) => (
        <View key={p.permissionId} style={styles.permissionWrap}>
          <PermissionBar
            request={p}
            onApprove={() => resolvePermission(p.permissionId, true)}
            onDeny={() => resolvePermission(p.permissionId, false)}
          />
        </View>
      ))}

      {uploading && (
        <View style={styles.uploadingBar}>
          <ActivityIndicator size="small" color="#3354d6" />
          <Text style={styles.uploadingText}>正在读取文件...</Text>
        </View>
      )}

      {uploadError && (
        <View style={styles.uploadErrorBar}>
          <Text style={styles.uploadErrorText}>{uploadError}</Text>
          <TouchableOpacity onPress={() => setUploadError(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <CloseIcon size={16} color="#dc2626" />
          </TouchableOpacity>
        </View>
      )}

      {filePreviews.length > 0 && (
        <View style={styles.filePreviewBar}>
          {filePreviews.map((file, idx) => (
            <View key={idx} style={styles.filePreviewItem}>
              {file.previewUrl ? (
                <Image source={{ uri: file.previewUrl }} style={styles.imageThumb} />
              ) : (
                <View style={styles.fileCard}>
                  <Text style={styles.fileIconText}>{fileIcon(file.name)}</Text>
                  <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                </View>
              )}
              <TouchableOpacity
                style={styles.fileRemoveBtn}
                onPress={() => removeFile(idx)}
                activeOpacity={0.7}
              >
                <CloseIcon size={11} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {listening && (
        <View style={styles.listeningBar}>
          <View style={styles.listeningDot} />
          <Text style={styles.listeningText}>正在聆听... 点击麦克风停止</Text>
        </View>
      )}

      <View style={styles.inputBar}>
        <TouchableOpacity style={styles.iconBtn} onPress={() => setShowAttachMenu(true)} activeOpacity={0.7} disabled={uploading}>
          <PlusCircleIcon size={22} color={uploading ? '#d4d4d8' : '#71717a'} />
        </TouchableOpacity>
        {voiceMode ? (
          <Pressable
            style={[
              styles.voiceBtn,
              recording && styles.voiceBtnRecording,
            ]}
            onPressIn={startVoiceRecording}
            onPressOut={() => stopVoiceRecording(true)}
            disabled={streaming}
          >
            {recording ? (
              <>
                <View style={styles.recordingDot} />
                <Text style={styles.voiceBtnText}>
                  松开发送 {recordingSecs}s
                </Text>
              </>
            ) : (
              <>
                <MicIcon size={20} color="#3354d6" />
                <Text style={styles.voiceBtnText}>按住说话</Text>
              </>
            )}
          </Pressable>
        ) : (
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder={listening ? '正在聆听...' : '给超级小金发消息...'}
            placeholderTextColor="#a1a1aa"
            value={input}
            onChangeText={(t) => { setInput(t); if (listening) stopListening() }}
            multiline
            maxLength={2000}
          />
        )}
        {streaming ? (
          <TouchableOpacity style={styles.stopBtn} onPress={stopGeneration} activeOpacity={0.7}>
            <StopIcon size={18} color="#fff" />
          </TouchableOpacity>
        ) : hasInput && !voiceMode ? (
          <TouchableOpacity style={styles.sendBtn} onPress={handleSend} activeOpacity={0.7}>
            <SendIcon size={20} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.iconBtn, voiceMode && styles.micActiveBtn, listening && styles.micActiveBtn]}
            onPress={() => {
              if (listening) { stopListening(); return }
              setVoiceMode((v) => !v)
            }}
            activeOpacity={0.7}
          >
            {voiceMode ? <MicFillIcon size={20} /> : listening ? <MicFillIcon size={20} /> : <MicIcon size={20} color="#71717a" />}
          </TouchableOpacity>
        )}
      </View>

      <Modal visible={showAttachMenu} transparent animationType="slide" onRequestClose={() => setShowAttachMenu(false)}>
        <Pressable style={styles.overlay} onPress={() => setShowAttachMenu(false)}>
          <View style={styles.actionSheet}>
            <TouchableOpacity style={styles.attachMenuItem} onPress={handlePickImage} activeOpacity={0.7}>
              <View style={[styles.attachMenuIcon, { backgroundColor: '#eff6ff' }]}>
                <ImageIcon size={22} color="#3354d6" />
              </View>
              <Text style={styles.attachMenuText}>选择图片</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.attachMenuItem} onPress={handlePickDocument} activeOpacity={0.7}>
              <View style={[styles.attachMenuIcon, { backgroundColor: '#f0fdf4' }]}>
                <FileIcon size={22} color="#16a34a" />
              </View>
              <Text style={styles.attachMenuText}>选择文件 (Word/PPT/PDF...)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, styles.cancelBtn]} onPress={() => setShowAttachMenu(false)} activeOpacity={0.7}>
              <Text style={styles.cancelBtnText}>取消</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f7f8' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: '#18181b', marginTop: 12 },
  emptyText: { color: '#a1a1aa', fontSize: 14 },
  emptyPrompts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 20, maxWidth: 340 },
  emptyPromptBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: '#e4e4e7', backgroundColor: '#f9f9fb' },
  emptyPromptText: { fontSize: 14, color: '#18181b', fontWeight: '500' },
  listWrap: { flex: 1, position: 'relative' },
  messageList: { flex: 1 },
  messageListContent: { padding: 16, paddingBottom: 8 },
  scrollBottomBtn: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  scrollBottomText: { fontSize: 13, color: '#3354d6', fontWeight: '600' },
  permissionWrap: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: '#f7f7f8' },
  uploadingBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fff' },
  uploadingText: { fontSize: 13, color: '#3354d6' },
  uploadErrorBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fef2f2' },
  uploadErrorText: { fontSize: 13, color: '#dc2626', flex: 1 },
  filePreviewBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  filePreviewItem: { position: 'relative' },
  imageThumb: { width: 60, height: 60, borderRadius: 8 },
  fileCard: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f4f4f5', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, maxWidth: 150 },
  fileIconText: { fontSize: 20 },
  fileName: { fontSize: 12, color: '#52525b', maxWidth: 100 },
  fileRemoveBtn: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center' },
  fileRemoveText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  listeningBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#fef2f2' },
  listeningDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ef4444' },
  listeningText: { fontSize: 13, color: '#dc2626' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8, gap: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f4f4f5', alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 40, maxHeight: 120, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: '#e4e4e7', borderRadius: 20, fontSize: 15, backgroundColor: '#f7f7f8', lineHeight: 22, color: '#18181b' },
  voiceBtn: {
    flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: '#e4e4e7', borderRadius: 20, backgroundColor: '#f7f7f8',
  },
  voiceBtnRecording: {
    backgroundColor: '#fef2f2', borderColor: '#ef4444',
  },
  voiceBtnText: { fontSize: 15, color: '#3354d6', fontWeight: '500' },
  recordingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ef4444' },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#3354d6', alignItems: 'center', justifyContent: 'center' },
  stopBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' },
  stopIcon: { width: 14, height: 14, borderRadius: 3, backgroundColor: '#fff' },
  micActiveBtn: { backgroundColor: '#fef2f2' },
  micIcon: { fontSize: 18 },
  micIconActive: { fontSize: 18 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  actionSheet: { backgroundColor: '#fff', borderRadius: 16, marginHorizontal: 12, marginBottom: 28, overflow: 'hidden' },
  attachMenuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingVertical: 16, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },
  attachMenuIcon: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  attachMenuText: { fontSize: 16, color: '#18181b', fontWeight: '500' },
  actionBtn: { paddingVertical: 16, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f5f5f5', alignItems: 'center' },
  actionBtnText: { fontSize: 16, color: '#18181b' },
  cancelBtn: { marginTop: 8, borderTopWidth: 8, borderTopColor: '#f4f4f5', borderBottomWidth: 0 },
  cancelBtnText: { fontSize: 16, color: '#3354d6', fontWeight: '600' },
})
