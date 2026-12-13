import { tr } from './locale'
import { normalizeReply } from './plain'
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
import { previewJSON, formulas } from './progressive'
import { Rich, custom, svgSource } from './Rich'
import { special } from './Lab'
import { repair } from './repair'
import Plot from './Plot'
import { CodeBlock } from './primitives'
setGenuiAssetBase('./engines/')
export class Boundary extends Component {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    return this.state.broken ? this.props.fallback : this.props.children
  }
}
const banned = new Set(['visual', 'html', 'map', 'audio', 'video', 'mermaid', 'embed', 'iframe'])
function checked(raw) {
  if (raw.length > 90000) return
  try {
    const data = JSON.parse(raw)
    let count = 0,
      removed = 0
    function check(n, depth) {
      if (!n || typeof n !== 'object') return
      if (++count > 1700 || depth > 20 || banned.has(n.type)) throw Error()
      for (const [key, v] of Object.entries(n)) {
        if (['__proto__', 'prototype', 'constructor'].includes(key)) throw Error()
        check(v, depth + 1)
      }
    }
    const root = data.type ? { items: [data] } : data
    if (!Array.isArray(root.items)) return
    function prune(items, depth = 0) {
      if (depth > 16) throw Error()
      return items.filter((n) => {
        try {
          if (!n?.type) throw Error()
          if (['card', 'grid', 'row', 'column', 'stack'].includes(n.type) && Array.isArray(n.items))
            n.items = prune(n.items, depth + 1)
          if (n.type === 'tabs' && Array.isArray(n.tabs))
            for (const tab of n.tabs)
              if (Array.isArray(tab.items)) tab.items = prune(tab.items, depth + 1)
          if (n.type === 'svg' && !svgSource(n.code)) throw Error()
          if (banned.has(n.type)) throw Error()
          if (
            !custom(n) &&
            !special({ items: [n] }) &&
            !['card', 'tabs', 'row', 'column', 'stack'].includes(n.type) &&
            !processGenuiSpec({ items: [n] }).spec?.items?.length
          )
            throw Error()
          return true
        } catch {
          removed++
          return false
        }
      })
    }
    root.items = prune(root.items.slice(0, 160))
    root.items = root.items.filter((n) => {
      try {
        check(n, 1)
        return true
      } catch {
        removed++
        return false
      }
    })
    check({ ...root, items: [] }, 0)
    repair(root)
    const build = (items) => {
      const units = []
      let group = []
      function flush() {
        if (!group.length) return
        try {
          const result = processGenuiSpec({ ...root, items: group })
          if (!result.spec?.items?.length) throw Error()
          const diff = result.errors.join(' ').match(/repair dropped (\d+)/)
          removed += Number(diff?.[1] || 0)
          units.push({ spec: result.spec })
        } catch {
          if (group.length === 1) removed++
          else for (const n of group) units.push(...build([n]))
        }
        group = []
      }
      for (const n of items) {
        const lab = special({ items: [n] })
        if (lab) {
          flush()
          units.push({ lab })
          continue
        }
        if (custom(n) || (n.type === 'card' && n.items?.some?.(custom))) {
          flush()
          units.push({
            n,
            children:
              ['card', 'grid'].includes(n.type) && Array.isArray(n.items)
                ? n.items.flatMap((x) => build([x]))
                : [],
          })
        } else {
          group.push(n)
          if (!root.computed?.length && !root.items.some((x) => x.type === 'submit' || x.when)) flush()
        }
      }
      flush()
      return units
    }
    const units = build(root.items)
    return { units, removed }
  } catch {}
}
function Card({ raw, slot, reply, partial }) {
  const ready = partial ? previewJSON(raw) : raw
  const data = useMemo(() => checked(ready), [ready])
  const pending = (
    <div className="building">
      <i />
      {tr('正在绘制交互卡片…')}
    </div>
  )
  const fallback = (
    <details className="fallback">
      <summary>{tr('卡片格式不完整，查看原文')}</summary>
      <CodeBlock code={raw} lang="json" />
    </details>
  )
  if (!data?.units.length) return partial ? pending : fallback
  function draw(units, key) {
    return units.map(({ n, lab, children, spec }, i) => {
      const id = i === 0 ? key : key + '.' + i
      return (
        <Boundary key={id} fallback={<small>{tr('已移除 1 个组件')}</small>}>
          {lab ||
            (n ? (
              <Rich n={n} Prose={Prose} Photo={Photo}>
                {draw(children, id)}
              </Rich>
            ) : spec.items.length === 1 && spec.items[0].type === 'plot' ? (
              <Plot node={spec.items[0]} />
            ) : (
              <GenuiBlock spec={spec} stateKey={id} />
            ))}
        </Boundary>
      )
    })
  }
  return (
    <div
      className="gen"
      onClick={(e) => {
        if (e.target.closest('[data-genui-svg] img')) window.zoomImage(e.target.src)
      }}
    >
      <GenuiActionContext.Provider
        value={(action, payload = {}) => {
          if (Array.isArray(payload.selected))
            return reply(action + '\n' + tr('我选择了') + payload.selected.join('、') + '。')
          const { type } = payload
          reply(
            action + (type === 'button' ? '' : '\n' + JSON.stringify(payload)),
            type !== 'button' && type !== 'choices',
          )
        }}
      >
        {draw(data.units, slot)}
      </GenuiActionContext.Provider>
      {partial ? (
        pending
      ) : data.removed > 0 ? (
        <small className="discard">
          {tr('已移除')} {data.removed} {tr('个组件')}
        </small>
      ) : null}
    </div>
  )
}
export function Photo({ src, alt }) {
  const [allow, set] = useState(false),
    [bad, error] = useState(false)
  if (!src || bad || !/^https:\/\/|^data:image\//.test(src))
    return <span>{alt || tr('图片不可用')}</span>
  if (!allow && src.startsWith('https:'))
    return (
      <button className="remote" onClick={() => set(true)}>
        {tr('加载图片 ·')} {alt || tr('查看原图')}
      </button>
    )
  return (
    <img
      className="pic"
      loading="lazy"
      src={src}
      alt={alt || tr('预览图片')}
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
  img: ({ src, alt }) => {
    if (!src?.startsWith('#sw-vector-')) return <Photo src={src} alt={alt} />
    try {
      const image = svgSource(decodeURIComponent(src.slice(11)))
      if (image)
        return <img className="vector" alt={alt} src={image} onClick={() => window.zoomImage(image)} />
    } catch {}
    return <small>{tr('图形不可用')}</small>
  },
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
export const Prose = memo(({ value, overrides, extraRemark }) => (
  <div className="prose">
    <Markdown
      components={overrides ? { ...components, ...overrides } : components}
      skipHtml
      remarkPlugins={extraRemark ? [gfm, math, extraRemark] : [gfm, math]}
      rehypePlugins={[[katex, { trust: false, throwOnError: false }]]}
    >
      {formulas(value).replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`|<svg\b[^]*?<\/svg>/gi, (svg) =>
        svg[0] === '<' && svgSource(svg)
          ? '![示意图](#sw-vector-' +
            encodeURIComponent(svg).replace(/\(/g, '%28').replace(/\)/g, '%29') +
            ')'
          : svg,
      )}
    </Markdown>
  </div>
))
export const Answer = memo(function Answer({ content, id, busy, reply, compact }) {
  content = normalizeReply(content)
  const blocks = []
  let cardCount = 0
  let start = 0
  const fence = /^ {0,3}```(?:json\s+)?dsh-ui[ \t]*\r?\n([\s\S]*?)(^ {0,3}```[ \t]*\r?$|(?![\s\S]))/gm
  for (const m of content.matchAll(fence)) {
    const k = id + '-' + m.index
    blocks.push(<Prose key={k + 'p'} value={content.slice(start, m.index)} />)
    const card = <Card key={k} raw={m[1]} slot={k} reply={reply} partial={!m[2] && busy} />
    if (compact && cardCount > 0) {
      const label = /"type"\s*:\s*"quiz"/.test(m[1])
        ? tr('展开自测')
        : /"type"\s*:\s*"(button|choices)"/.test(m[1])
          ? tr('查看后续选项')
          : tr('展开补充交互')
      blocks.push(
        <details className="extraCard" key={k}>
          <summary>{label}</summary>
          {card}
        </details>,
      )
    } else blocks.push(card)
    cardCount++
    start = m.index + m[0].length
  }
  return (
    <Boundary fallback={<div className="plain">{content}</div>}>
      {blocks}
      <Prose value={content.slice(start)} />
    </Boundary>
  )
})
