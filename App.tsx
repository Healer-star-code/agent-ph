import React, { useState, useCallback } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, StatusBar,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { ChatScreen } from './src/screens/ChatScreen'
import { SessionListScreen } from './src/screens/SessionListScreen'
import { SettingsScreen } from './src/screens/SettingsScreen'
import { Drawer } from './src/components/Drawer'
import { AppIcon } from './src/components/AppIcon'
import { useChatStore } from './src/store/chatStore'
import type { SessionInfo } from './src/types'

type Page = 'chat' | 'sessions' | 'settings'

export default function App() {
  const [page, setPage] = useState<Page>('chat')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { currentSession, selectSession, isDark, testConnection, loadSessions, newSession, setServerUrl } = useChatStore()

  React.useEffect(() => {
    ;(async () => {
      try {
        const savedUrl = await AsyncStorage.getItem('server_url')
        if (savedUrl) setServerUrl(savedUrl)
      } catch { /* ignore */ }
      testConnection()
      loadSessions().then(async () => {
        try {
          const defaultId = await AsyncStorage.getItem('default_session_id')
          if (defaultId) {
            const { sessions } = useChatStore.getState()
            const session = sessions.find((s) => s.id === defaultId)
            if (session) {
              await selectSession(session)
              if (!useChatStore.getState().currentSession) {
                await AsyncStorage.removeItem('default_session_id')
              }
            }
          }
        } catch { /* ignore */ }
      })
    })()
  }, [])

  const handleSelectSession = useCallback(async (session: SessionInfo) => {
    await selectSession(session)
    setPage('chat')
  }, [selectSession])

  function handleNewChat() {
    newSession()
    setPage('chat')
  }

  function renderPage() {
    switch (page) {
      case 'chat':
        return <ChatScreen onNavigate={(p) => setPage(p as Page)} />
      case 'sessions':
        return (
          <SessionListScreen
            onSelectSession={handleSelectSession}
            onNavigate={(p) => setPage(p as Page)}
          />
        )
      case 'settings':
        return <SettingsScreen />
    }
  }

  function getTitle(): string {
    switch (page) {
      case 'chat': return currentSession?.name || '超级小金'
      case 'sessions': return '历史会话'
      case 'settings': return '设置'
    }
  }

  return (
    <SafeAreaProvider>
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" translucent={false} />

      {/* Header */}
      <View style={styles.header}>
        {page === 'chat' ? (
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => setDrawerOpen(true)}
            activeOpacity={0.6}
          >
            <AppIcon name="menu" size={24} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => setPage('chat')}
            activeOpacity={0.6}
          >
            <AppIcon name="chevron-back" size={24} color="#3354d6" />
          </TouchableOpacity>
        )}

        <Text style={styles.headerTitle} numberOfLines={1}>
          {getTitle()}
        </Text>

        {page === 'chat' ? (
          <TouchableOpacity
            style={styles.headerBtn}
            onPress={() => setPage('sessions')}
            activeOpacity={0.6}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <AppIcon name="chatbubbles" size={22} />
          </TouchableOpacity>
        ) : page === 'sessions' ? (
          <TouchableOpacity
            style={[styles.headerBtn, styles.newChatBtnWrap]}
            onPress={handleNewChat}
            activeOpacity={0.6}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.newChatBtn}>新建</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerBtn} />
        )}
      </View>

      {/* Page content */}
      <View style={styles.content}>
        {renderPage()}
      </View>

      {/* Drawer */}
      <Drawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectSession={handleSelectSession}
        onNavigate={(p) => { setPage(p as Page); setDrawerOpen(false) }}
      />
    </SafeAreaView>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    backgroundColor: '#fff',
  },
  headerBtn: {
    width: 36, height: 36,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 10,
  },
  newChatBtn: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3354d6',
  },
  newChatBtnWrap: {
    paddingHorizontal: 12,
    width: undefined,
    flexDirection: 'row',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: '#18181b',
    paddingHorizontal: 8,
  },
  content: {
    flex: 1,
  },
})
