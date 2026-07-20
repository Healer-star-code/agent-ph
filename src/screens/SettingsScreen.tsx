import React from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useChatStore } from '../store/chatStore'

export function SettingsScreen() {
  const {
    serverUrl, setServerUrl,
    password, setPassword,
    testConnection, connected,
  } = useChatStore()

  const [testing, setTesting] = React.useState(false)

  React.useEffect(() => {
    AsyncStorage.setItem('server_url', serverUrl).catch(() => { /* ignore */ })
  }, [serverUrl])

  async function handleTest() {
    setTesting(true)
    await testConnection()
    setTesting(false)
  }

  return (
    <ScrollView style={styles.container}>
      {/* Connection */}
      <View style={styles.section}>
        <Text style={styles.sectionHeader}>连接</Text>

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Text style={styles.label}>服务器地址</Text>
            <Text style={styles.desc}>电脑端的 super-king 服务地址</Text>
          </View>
        </View>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={serverUrl}
            onChangeText={setServerUrl}
            placeholder="http://192.168.157.117:3000"
            placeholderTextColor="#a1a1aa"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Text style={styles.label}>访问密码</Text>
            <Text style={styles.desc}>用于身份验证</Text>
          </View>
        </View>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="输入访问密码"
            placeholderTextColor="#a1a1aa"
            secureTextEntry
          />
        </View>

        <View style={[styles.row, { justifyContent: 'center', paddingVertical: 8 }]}>
          <TouchableOpacity
            style={styles.testBtn}
            onPress={handleTest}
            disabled={testing}
            activeOpacity={0.7}
          >
            <Text style={styles.testBtnText}>
              {testing ? '测试中...' : '测试连接'}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.connStatus}>
          {connected ? '已连接' : '未连接'}
        </Text>
      </View>

      {/* About */}
      <View style={styles.section}>
        <Text style={styles.sectionHeader}>关于</Text>

        <View style={styles.row}>
          <Text style={styles.label}>版本号</Text>
          <Text style={styles.value}>v1.0.3</Text>
        </View>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f7f8' },
  section: {
    backgroundColor: '#fff',
    marginBottom: 12,
    paddingVertical: 8,
  },
  sectionHeader: {
    fontSize: 13, fontWeight: '600', color: '#71717a',
    textTransform: 'uppercase', letterSpacing: 0.4,
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8,
  },
  row: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    minHeight: 48,
  },
  rowLeft: { flex: 1 },
  label: { fontSize: 16, color: '#18181b', fontWeight: '500' },
  desc: { fontSize: 13, color: '#a1a1aa', marginTop: 2 },
  value: { fontSize: 15, color: '#a1a1aa' },
  chevron: { fontSize: 22, color: '#d4d4d8', fontWeight: '300' },
  inputWrap: { paddingHorizontal: 16, paddingBottom: 14 },
  input: {
    paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1, borderColor: '#e4e4e7', borderRadius: 10,
    fontSize: 15, backgroundColor: '#f7f7f8', color: '#18181b',
    fontFamily: 'monospace',
  },
  testBtn: {
    width: '100%', paddingVertical: 12,
    borderRadius: 10, backgroundColor: '#3354d6',
    alignItems: 'center',
  },
  testBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  connStatus: { fontSize: 13, color: '#a1a1aa', textAlign: 'center', paddingBottom: 12 },
})
