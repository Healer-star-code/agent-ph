import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, Modal,
  StyleSheet, FlatList, Pressable,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useChatStore } from '../store/chatStore'
import { PinIcon, DotsIcon, EditIcon, TrashIcon, ChatbubbleIcon, SearchIcon } from '../components/Icons'
import type { SessionInfo } from '../types'

const PINNED_KEY = 'pinned_session_ids'
const DEFAULT_KEY = 'default_session_id'

interface Props {
  onSelectSession: (session: SessionInfo) => void
  onNavigate: (page: string) => void
}

export function SessionListScreen({ onSelectSession, onNavigate }: Props) {
  const { sessions, loadSessions, loading, deleteSession, renameSession } = useChatStore()
  const [search, setSearch] = useState('')
  const [actionSession, setActionSession] = useState<SessionInfo | null>(null)
  const [deleting, setDeleting] = useState<SessionInfo | null>(null)
  const [renaming, setRenaming] = useState<SessionInfo | null>(null)
  const [renameText, setRenameText] = useState('')
  const [pinnedIds, setPinnedIds] = useState<string[]>([])
  const [defaultId, setDefaultId] = useState<string | null>(null)

  useEffect(() => {
    loadSessions()
    loadLocalState()
  }, [])

  async function loadLocalState() {
    try {
      const [pinnedRaw, defaultRaw] = await Promise.all([
        AsyncStorage.getItem(PINNED_KEY),
        AsyncStorage.getItem(DEFAULT_KEY),
      ])
      if (pinnedRaw) setPinnedIds(JSON.parse(pinnedRaw))
      if (defaultRaw) setDefaultId(defaultRaw)
    } catch { /* ignore */ }
  }

  const sortedSessions = useCallback((list: SessionInfo[]) => {
    return [...list].sort((a, b) => {
      const aPinned = pinnedIds.includes(a.id) ? 1 : 0
      const bPinned = pinnedIds.includes(b.id) ? 1 : 0
      if (aPinned !== bPinned) return bPinned - aPinned
      return new Date(b.modified).getTime() - new Date(a.modified).getTime()
    })
  }, [pinnedIds])

  const filtered = search
    ? sessions.filter((s) => (s.name ?? s.id).toLowerCase().includes(search.toLowerCase()))
    : sessions

  const displaySessions = sortedSessions(filtered)

  function handleSelect(session: SessionInfo) {
    onSelectSession(session)
    onNavigate('chat')
  }

  async function togglePin(id: string) {
    setActionSession(null)
    const next = pinnedIds.includes(id)
      ? pinnedIds.filter((x) => x !== id)
      : [...pinnedIds, id]
    setPinnedIds(next)
    try { await AsyncStorage.setItem(PINNED_KEY, JSON.stringify(next)) } catch { /* ignore */ }
  }

  async function setDefault(id: string) {
    setActionSession(null)
    const next = defaultId === id ? null : id
    setDefaultId(next)
    try {
      if (next) await AsyncStorage.setItem(DEFAULT_KEY, next)
      else await AsyncStorage.removeItem(DEFAULT_KEY)
    } catch { /* ignore */ }
  }

  function startRename(session: SessionInfo) {
    setActionSession(null)
    setRenaming(session)
    setRenameText(session.name || '')
  }

  async function confirmRename() {
    if (renaming && renameText.trim()) {
      await renameSession(renaming.id, renameText.trim())
    }
    setRenaming(null)
    setRenameText('')
  }

  async function confirmDelete() {
    if (deleting) {
      const id = deleting.id
      setDeleting(null)
      if (defaultId === id) await setDefault(id)
      if (pinnedIds.includes(id)) await togglePin(id)
      await deleteSession(id)
    }
  }

  function renderItem({ item }: { item: SessionInfo }) {
    const isPinned = pinnedIds.includes(item.id)
    const isDefault = defaultId === item.id

    return (
      <View style={styles.itemRow}>
        <TouchableOpacity
          style={styles.item}
          onPress={() => handleSelect(item)}
          activeOpacity={0.6}
        >
          <View style={[styles.avatar, isPinned && styles.avatarPinned]}>
            <Text style={styles.avatarText}>
              {(item.name?.[0] ?? 'S').toUpperCase()}
            </Text>
          </View>
          <View style={styles.info}>
            <View style={styles.titleRow}>
              {isPinned && <PinIcon size={13} color="#f59e0b" />}
              <Text style={styles.title} numberOfLines={1}>
                {item.name || '新对话'}
              </Text>
            </View>
            <Text style={styles.preview} numberOfLines={1}>
              {item.firstMessage || (item.messageCount > 0 ? `${item.messageCount} 条消息` : '点击开始对话')}
            </Text>
            {isDefault && <Text style={styles.defaultBadge}>默认会话</Text>}
          </View>
          <View style={styles.meta}>
            <Text style={styles.time}>{fmtTime(item.modified)}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.dotsBtn}
          onPress={() => setActionSession(item)}
          activeOpacity={0.6}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <DotsIcon size={20} color="#a1a1aa" />
        </TouchableOpacity>
      </View>
    )
  }

  const actionSessionPinned = actionSession ? pinnedIds.includes(actionSession.id) : false
  const actionSessionDefault = actionSession ? defaultId === actionSession.id : false

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <TextInput
          style={styles.searchInput}
          placeholder="搜索会话..."
          placeholderTextColor="#a1a1aa"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      <FlatList
        data={displaySessions}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={displaySessions.length === 0 ? styles.emptyContainer : undefined}
        ListEmptyComponent={
          loading ? (
            <Text style={styles.emptyText}>加载中...</Text>
          ) : search ? (
            <Text style={styles.emptyText}>无匹配结果</Text>
          ) : (
            <Text style={styles.emptyText}>暂无会话</Text>
          )
        }
      />

      {/* Action sheet (three dots) */}
      <Modal
        visible={actionSession !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActionSession(null)}
      >
        <Pressable style={styles.overlay} onPress={() => setActionSession(null)}>
          <View style={styles.actionSheet}>
            <Text style={styles.actionTitle} numberOfLines={1}>
              {actionSession?.name || '新对话'}
            </Text>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => actionSession && togglePin(actionSession.id)}
              activeOpacity={0.7}
            >
              <PinIcon size={18} color="#18181b" />
              <Text style={styles.actionBtnText}>
                {actionSessionPinned ? '取消顶置' : '顶置'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => actionSession && startRename(actionSession)}
              activeOpacity={0.7}
            >
              <EditIcon size={18} color="#18181b" />
              <Text style={styles.actionBtnText}>重命名</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => actionSession && setDefault(actionSession.id)}
              activeOpacity={0.7}
            >
              <ChatbubbleIcon size={18} color="#18181b" />
              <Text style={styles.actionBtnText}>
                {actionSessionDefault ? '取消默认会话' : '设为默认聊天框'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.deleteBtn]}
              onPress={() => {
                if (actionSession) {
                  setDeleting(actionSession)
                  setActionSession(null)
                }
              }}
              activeOpacity={0.7}
            >
              <TrashIcon size={18} color="#ef4444" />
              <Text style={styles.deleteBtnText}>删除</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, styles.cancelBtn]}
              onPress={() => setActionSession(null)}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>取消</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        visible={deleting !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleting(null)}
      >
        <Pressable style={styles.overlayCenter} onPress={() => setDeleting(null)}>
          <View style={styles.dialog} onStartShouldSetResponder={() => true}>
            <Text style={styles.dialogTitle}>删除会话</Text>
            <Text style={styles.dialogDesc}>
              确定删除「{deleting?.name || '新对话'}」吗？删除后无法恢复。
            </Text>
            <View style={styles.dialogBtns}>
              <TouchableOpacity
                style={styles.dialogBtn}
                onPress={() => setDeleting(null)}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogBtn, styles.dialogDeleteBtn]}
                onPress={confirmDelete}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogConfirmText}>删除</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Rename dialog */}
      <Modal
        visible={renaming !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRenaming(null)}
      >
        <Pressable style={styles.overlay} onPress={() => setRenaming(null)}>
          <View style={styles.dialog} onStartShouldSetResponder={() => true}>
            <Text style={styles.dialogTitle}>重命名会话</Text>
            <TextInput
              style={styles.dialogInput}
              value={renameText}
              onChangeText={setRenameText}
              placeholder="输入会话名称"
              placeholderTextColor="#a1a1aa"
              autoFocus
              maxLength={50}
            />
            <View style={styles.dialogBtns}>
              <TouchableOpacity
                style={styles.dialogBtn}
                onPress={() => setRenaming(null)}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.dialogBtn, styles.dialogConfirmBtn]}
                onPress={confirmRename}
                activeOpacity={0.7}
              >
                <Text style={styles.dialogConfirmText}>确认</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  )
}

function fmtTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return `${mins}分钟前`
  if (hours < 24) return `${hours}小时前`
  if (days < 7) return `${days}天前`
  return new Date(dateStr).toLocaleDateString('zh-CN')
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  searchBar: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  searchInput: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 10, backgroundColor: '#f4f4f5',
    fontSize: 14, color: '#18181b',
  },
  list: { flex: 1 },
  emptyContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
  },
  emptyText: { color: '#a1a1aa', fontSize: 15 },
  itemRow: {
    flexDirection: 'row', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },
  item: {
    flex: 1,
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 16,
    gap: 12,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: '#3354d6',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarPinned: {
    backgroundColor: '#f59e0b',
  },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  info: { flex: 1, minWidth: 0 },
  titleRow: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  pinIcon: { fontSize: 13 },
  title: { fontSize: 15, fontWeight: '600', color: '#18181b' },
  preview: { fontSize: 13, color: '#71717a', marginTop: 3 },
  defaultBadge: {
    fontSize: 11, color: '#3354d6', fontWeight: '600',
    marginTop: 3,
  },
  meta: { alignItems: 'flex-end' },
  time: { fontSize: 12, color: '#a1a1aa' },
  dotsBtn: {
    paddingHorizontal: 12, paddingVertical: 14,
  },
  dots: {
    fontSize: 22, color: '#a1a1aa', fontWeight: '700',
  },
  // Modal overlay
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  overlayCenter: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
  },
  // Action sheet
  actionSheet: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginHorizontal: 12,
    marginBottom: 28,
    overflow: 'hidden',
  },
  actionTitle: {
    fontSize: 14, fontWeight: '600', color: '#a1a1aa',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#f0f0f0',
  },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 16, paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },
  actionBtnText: {
    fontSize: 16, color: '#18181b',
  },
  deleteBtn: {
    borderBottomWidth: 0,
  },
  deleteBtnText: {
    fontSize: 16, color: '#ef4444',
  },
  cancelBtn: {
    marginTop: 8,
    borderTopWidth: 8, borderTopColor: '#f4f4f5',
  },
  cancelBtnText: {
    fontSize: 16, color: '#3354d6', fontWeight: '600',
  },
  // Rename dialog
  dialog: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginHorizontal: 32,
    padding: 20,
  },
  dialogTitle: {
    fontSize: 17, fontWeight: '700', color: '#18181b',
    marginBottom: 16, textAlign: 'center',
  },
  dialogDesc: {
    fontSize: 14, color: '#52525b', lineHeight: 20,
    marginBottom: 16, textAlign: 'center',
  },
  dialogDeleteBtn: {
    backgroundColor: '#ef4444',
  },
  dialogInput: {
    borderWidth: 1, borderColor: '#e4e4e7', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#18181b',
    marginBottom: 16,
  },
  dialogBtns: {
    flexDirection: 'row', gap: 12,
  },
  dialogBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 10,
    alignItems: 'center',
  },
  dialogCancelText: {
    fontSize: 15, color: '#71717a', fontWeight: '600',
  },
  dialogConfirmBtn: {
    backgroundColor: '#3354d6',
  },
  dialogConfirmText: {
    fontSize: 15, color: '#fff', fontWeight: '600',
  },
})
