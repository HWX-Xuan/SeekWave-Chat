import { Component, memo, useMemo, useState } from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import math from 'remark-math'
import katex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import {
  GenuiBlock,
  GenuiActionContext,
  processGenuiSpec,
  setGenuiAssetBase,
} from '@changfenhuang/dsh-genui/embed'
import { special } from './Lab'
import Plot from './Plot'
import { CodeBlock } from './primitives'
setGenuiAssetBase('./engines/')
class Boundary extends Component {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    return this.state.broken ? this.props.fallback : this.props.children
  }
}
function checked(raw) {
  if (raw.length > 90000) return
  try {
    const data = JSON.parse(raw)
    let count = 0
    function check(n, depth) {
      if (!n || typeof n !== 'object') return
      if (
        ++count > 1700 ||
        depth > 20 ||
        ['visual', 'html', 'map', 'audio', 'video', 'mermaid', 'embed', 'iframe'].includes(n.type)
      )
        throw Error()
      for (const [k, value] of Object.entries(n)) {
        if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error()
        check(value, depth + 1)
      }
    }
    check(data, 0)
    const lab = special(data)
    if (lab) return { lab }
    const result = processGenuiSpec(data)
    if (result.spec?.items?.length && !result.errors.some((s) => s.includes('repair dropped'))) {
      check(result.spec, 0)
      return result.spec
    }
  } catch {}
}
function Card({ raw, slot, reply }) {
  const spec = useMemo(() => checked(raw), [raw])
  const fallback = (
    <details className="fallback">
      <summary>卡片格式不完整，查看原文</summary>
      <CodeBlock code={raw} lang="json" />
    </details>
  )
  if (!spec) return fallback
  if (spec.lab) return <Boundary fallback={fallback}>{spec.lab}</Boundary>
  const graph = spec.items.length === 1 && spec.items[0].type === 'plot'
  return (
    <Boundary fallback={fallback}>
      <div
        className="gen"
        onClick={(e) => {
          if (e.target.closest('[data-genui-svg] img')) window.zoomImage(e.target.src)
        }}
      >
        {graph ? (
          <Plot node={spec.items[0]} />
        ) : (
          <GenuiActionContext.Provider
            value={(action, payload = {}) => {
              if (Array.isArray(payload.selected)) {
                reply(action + '\n我选择了' + payload.selected.join('、') + '。')
                return
              }
              const { type } = payload
              const extra = type === 'button' ? '' : '\n' + JSON.stringify(payload)
              const msg = action + extra
              if (type === 'button' || type === 'choices') reply(msg)
              else reply(msg, true)
            }}
          >
            <GenuiBlock spec={spec} stateKey={slot} />
          </GenuiActionContext.Provider>
        )}
      </div>
    </Boundary>
  )
}
export function Photo({ src, alt }) {
  const [allow, set] = useState(false),
    [bad, error] = useState(false)
  if (!src || bad || !/^https:\/\/|^data:image\//.test(src)) return <span>{alt || '图片不可用'}</span>
  if (!allow && src.startsWith('https:'))
    return (
      <button className="remote" onClick={() => set(true)}>
        加载图片 · {alt || '查看原图'}
      </button>
    )
  return (
    <img
      className="pic"
      loading="lazy"
      src={src}
      alt={alt || '预览图片'}
      onError={() => error(true)}
      onClick={() => window.zoomImage(src)}
    />
  )
}
const components = {
  table: ({ children }) => (
    <div className="table">
      <table>{children}</table>
    </div>
  ),
  img: Photo,
  a: ({ href, children }) => (
    <button className="link" onClick={() => href?.startsWith('https://') && window.openLink(href)}>
      {children}
    </button>
  ),
  pre: ({ children }) => (
    <CodeBlock
      code={String(children.props?.children ?? '').trimEnd()}
      lang={children.props?.className?.replace('language-', '')}
    />
  ),
}
const Prose = memo(({ value }) => (
  <div className="prose">
    <Markdown
      components={components}
      skipHtml
      remarkPlugins={[gfm, math]}
      rehypePlugins={[[katex, { trust: false, throwOnError: false }]]}
    >
      {value}
    </Markdown>
  </div>
))
export const Answer = memo(function Answer({ content, id, busy, reply }) {
  const blocks = []
  let start = 0
  const fence = /^ {0,3}```(?:json\s+)?dsh-ui[ \t]*\r?\n([\s\S]*?)(^ {0,3}```[ \t]*\r?$|(?![\s\S]))/gm
  for (const m of content.matchAll(fence)) {
    const k = id + '-' + m.index
    blocks.push(<Prose key={k + 'p'} value={content.slice(start, m.index)} />)
    blocks.push(
      !m[2] && busy ? (
        <div key={k} className="building">
          正在绘制交互卡片…
        </div>
      ) : (
        <Card key={k} raw={m[1]} slot={k} reply={reply} />
      ),
    )
    start = m.index + m[0].length
  }
  return (
    <Boundary fallback={<div className="plain">{content}</div>}>
      {blocks}
      <Prose value={content.slice(start)} />
    </Boundary>
  )
})
