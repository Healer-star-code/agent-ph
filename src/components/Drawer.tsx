import React, { useState } from 'react'
import {
  View, Text, TouchableOpacity,
  StyleSheet, ScrollView,
} from 'react-native'
import { useChatStore } from '../store/chatStore'
import { XiaojinLogo } from './XiaojinLogo'
import { AppIcon } from './AppIcon'
import type { SessionInfo } from '../types'

const SKILLS = [
  { name: 'docx', icon: '📝', desc: '创建、读取、编辑 Word 文档(.docx)，支持表格、目录、页码等格式' },
  { name: 'pdf', icon: '📄', desc: 'PDF 文件处理：提取文本/表格、合并拆分、水印、OCR 识别、加密解密' },
  { name: 'pptx', icon: '📊', desc: '创建、读取、编辑 PowerPoint 演示文稿(.pptx)，支持模板和布局' },
  { name: 'xlsx', icon: '📈', desc: 'Excel 表格处理：读写 .xlsx/.csv，支持公式、图表、数据清洗' },
  { name: 'skill-creator', icon: '🛠️', desc: '创建和管理自定义技能，运行评估测试技能效果' },
]

interface DrawerProps {
  visible: boolean
  onClose: () => void
  onSelectSession: (s: SessionInfo) => void
  onNavigate: (page: string) => void
}

export function Drawer({ visible, onClose, onSelectSession, onNavigate }: DrawerProps) {
  const { sessions, newSession } = useChatStore()
  const [showSkills, setShowSkills] = useState(false)

  if (!visible) return null

  const recentSessions = sessions.slice(0, 3)

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.overlay} onPress={onClose} activeOpacity={1} />
      <View style={styles.drawer}>
        {/* Header */}
        <View style={styles.header}>
          <XiaojinLogo size={48} />
          <Text style={styles.appName}>超级小金</Text>
          <Text style={styles.appTagline}>你的 AI 智能助手</Text>
        </View>

        <ScrollView style={styles.menu}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { newSession(); onNavigate('chat'); onClose() }}
          >
            <AppIcon name="chatbubble" size={20} color="#3354d6" />
            <Text style={[styles.menuText, { color: '#3354d6', fontWeight: '600' }]}>开始新对话</Text>
          </TouchableOpacity>

          {/* Recent sessions */}
          {recentSessions.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>最近会话</Text>
              {recentSessions.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={styles.recentItem}
                  onPress={() => { onSelectSession(s); onClose() }}
                >
                  <View style={[styles.recentDot, s.active && styles.recentDotActive]} />
                  <Text style={styles.recentName} numberOfLines={1}>
                    {s.name || s.id.slice(0, 12)}
                  </Text>
                  <Text style={styles.recentTime}>{fmtTime(s.modified)}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.menuItem, { borderBottomWidth: 0 }]}
                onPress={() => { onNavigate('sessions'); onClose() }}
              >
                <AppIcon name="list" size={20} color="#3354d6" />
                <Text style={[styles.menuText, { color: '#3354d6', fontWeight: '600' }]}>
                  查看全部会话 →
                </Text>
              </TouchableOpacity>
            </>
          )}

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setShowSkills(!showSkills)}
            activeOpacity={0.7}
          >
            <AppIcon name="cube" size={20} />
            <Text style={styles.menuText}>技能库</Text>
            <Text style={styles.chevron}>{showSkills ? '▾' : '▸'}</Text>
          </TouchableOpacity>

          {showSkills && (
            <View style={styles.skillList}>
              {SKILLS.map((skill) => (
                <View key={skill.name} style={styles.skillItem}>
                  <Text style={styles.skillIcon}>{skill.icon}</Text>
                  <View style={styles.skillInfo}>
                    <Text style={styles.skillName}>{skill.name}</Text>
                    <Text style={styles.skillDesc} numberOfLines={2}>{skill.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { onNavigate('settings'); onClose() }}
          >
            <AppIcon name="settings" size={20} />
            <Text style={styles.menuText}>设置</Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.footer}>
          <Text style={styles.footerText}>超级小金 v1.0.0 · 已连接</Text>
        </View>
      </View>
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
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 200,
    flexDirection: 'row',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  drawer: {
    width: '80%',
    maxWidth: 320,
    height: '100%',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 30,
    elevation: 20,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 20,
    backgroundColor: '#3354d6',
  },
  appName: { color: '#fff', fontSize: 18, fontWeight: '700', marginTop: 10 },
  appTagline: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 2 },
  menu: { flex: 1, paddingVertical: 8 },
  menuItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 20,
    gap: 12,
  },
  menuText: { fontSize: 15, fontWeight: '500', color: '#18181b' },
  chevron: { fontSize: 12, color: '#a1a1aa', marginLeft: 'auto' },
  skillList: { paddingHorizontal: 20, paddingBottom: 8 },
  skillItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 8 },
  skillIcon: { fontSize: 18, marginTop: 2 },
  skillInfo: { flex: 1 },
  skillName: { fontSize: 14, fontWeight: '600', color: '#18181b' },
  skillDesc: { fontSize: 12, color: '#71717a', marginTop: 2, lineHeight: 16 },
  sectionLabel: {
    fontSize: 12, fontWeight: '600', color: '#a1a1aa',
    paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4,
    textTransform: 'uppercase', letterSpacing: 0.4,
  },
  recentItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: 20, gap: 10,
  },
  recentDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#d4d4d8',
  },
  recentDotActive: { backgroundColor: '#10b981' },
  recentName: { flex: 1, fontSize: 14, color: '#18181b' },
  recentTime: { fontSize: 12, color: '#a1a1aa' },
  divider: {
    height: 1, backgroundColor: '#f0f0f0',
    marginHorizontal: 16, marginVertical: 6,
  },
  footer: {
    padding: 16, borderTopWidth: 1, borderTopColor: '#f0f0f0',
    alignItems: 'center',
  },
  footerText: { fontSize: 12, color: '#a1a1aa' },
})
