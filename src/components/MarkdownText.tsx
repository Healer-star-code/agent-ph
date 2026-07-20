import React from 'react'
import { Text, StyleSheet } from 'react-native'
import Markdown from 'react-native-markdown-display'
import { CodeBlock } from './CodeBlock'

interface MarkdownTextProps {
  content: string
}

const styles = StyleSheet.create({
  body: {
    fontSize: 15,
    lineHeight: 24,
    color: '#18181b',
  },
  heading1: {
    fontSize: 22,
    fontWeight: '700',
    color: '#18181b',
    marginTop: 16,
    marginBottom: 8,
  },
  heading2: {
    fontSize: 19,
    fontWeight: '700',
    color: '#18181b',
    marginTop: 14,
    marginBottom: 6,
  },
  heading3: {
    fontSize: 17,
    fontWeight: '600',
    color: '#18181b',
    marginTop: 12,
    marginBottom: 4,
  },
  heading4: {
    fontSize: 16,
    fontWeight: '600',
    color: '#27272a',
    marginTop: 10,
    marginBottom: 4,
  },
  heading5: {
    fontSize: 15,
    fontWeight: '600',
    color: '#27272a',
    marginTop: 8,
    marginBottom: 2,
  },
  heading6: {
    fontSize: 14,
    fontWeight: '600',
    color: '#52525b',
    marginTop: 8,
    marginBottom: 2,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 8,
  },
  strong: {
    fontWeight: '700',
  },
  em: {
    fontStyle: 'italic',
  },
  s: {
    textDecorationLine: 'line-through',
  },
  code_inline: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    fontFamily: 'monospace',
    fontSize: 14,
    color: '#d6336c',
  },
  bullet_list: {
    marginVertical: 4,
    paddingLeft: 8,
  },
  ordered_list: {
    marginVertical: 4,
    paddingLeft: 8,
  },
  list_item: {
    marginVertical: 2,
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: '#d4d4d8',
    paddingLeft: 12,
    marginVertical: 8,
    opacity: 0.8,
  },
  link: {
    color: '#3354d6',
    textDecorationLine: 'underline',
  },
  hr: {
    height: 1,
    backgroundColor: '#e4e4e7',
    marginVertical: 12,
  },
  table: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 6,
    marginVertical: 8,
    overflow: 'hidden',
  },
  thead: {
    backgroundColor: '#f4f4f5',
  },
  th: {
    padding: 8,
    fontWeight: '600',
    fontSize: 14,
  },
  tr: {
    borderBottomWidth: 1,
    borderBottomColor: '#e4e4e7',
  },
  td: {
    padding: 8,
    fontSize: 14,
  },
})

export function MarkdownText({ content }: MarkdownTextProps) {
  return (
    <Markdown
      style={styles}
      rules={{
        fence: (node) => {
          const lang = (node as any).info || ''
          return (
            <CodeBlock key={node.key} code={node.content} lang={lang} />
          )
        },
        code_block: (node) => {
          return (
            <CodeBlock key={node.key} code={node.content} lang="" />
          )
        },
      }}
    >
      {content}
    </Markdown>
  )
}
