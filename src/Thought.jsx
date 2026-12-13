import { Children, memo, useLayoutEffect, useRef, useState } from 'react'
import { ChevronsUpDown, ChevronRight, Search, FileText, FileSearch, Link2 } from 'lucide-react'
import { Boundary, Prose } from './Cards'
import { normalizeReply } from './plain'
import { timeline, webUrl } from './web.js'
import { tr, english } from './locale'

function hostName(url) {
  const safe = webUrl(url)
  return safe ? new URL(safe).hostname.replace(/^www\./, '') : ''
}
function Sites({ refs }) {
  const hosts = [...new Set(refs.map((r) => hostName(r.url)).filter(Boolean))]
  return (
    <span className="sites" aria-hidden="true">
      {hosts.slice(0, 4).map((host) => (
        <i key={host}>{host[0].toUpperCase()}</i>
      ))}
    </span>
  )
}
function label({ kind, status, refs }) {
  const count = refs.length
  if (status === 'pending')
    return kind === 'search'
      ? tr('正在联网检索…')
      : kind === 'find'
        ? tr('正在页内查找…')
        : tr('正在浏览…')
  if (status === 'failed')
    return kind === 'search' ? tr('搜索失败') : kind === 'find' ? tr('页内查找失败') : tr('浏览失败')
  if (kind === 'find') return tr('已在页内查找')
  if (kind === 'sources') return tr('参考来源') + ' · ' + count
  if (kind === 'search')
    return english() && count === 1
      ? 'Found 1 web result'
      : tr('搜索到') + ' ' + count + ' ' + tr('个网页')
  return english() && count === 1 ? 'Read 1 page' : tr('已浏览') + ' ' + count + ' ' + tr('个页面')
}
function Activity({ item, sources, expand }) {
  const Icon = { browse: FileText, search: Search, find: FileSearch, sources: Link2 }[item.kind]
  const title = (
    <>
      <Icon className="traceIcon" size={17} />
      <span>{label(item)}</span>
      <Sites refs={item.refs} />
    </>
  )
  if (!item.refs.length) return <div className="traceStep toolStep">{title}</div>
  return (
    <details
      className="traceStep"
      onToggle={(e) => {
        if (e.currentTarget.open) expand()
      }}
    >
      <summary className="toolStep">
        {title}
        <ChevronRight size={14} />
      </summary>
      {item.refs.map((r) => {
        const index = sources?.findIndex((s) => s.url === r.url) ?? -1
        return (
          <button className="traceLink" key={r.url} onClick={() => window.openLink(r.url)}>
            {index >= 0 ? '[' + (index + 1) + '] ' : ''}
            {r.title}
            {r.title !== r.url && <small>{hostName(r.url)}</small>}
          </button>
        )
      })}
    </details>
  )
}

// Only animate newly arrived text. Keep the settled prefix in one text node.
const AnimatedText = memo(function AnimatedText({ text }) {
  const previous = useRef('')
  const runs = useRef([])
  // Markdown can turn a text suffix into a new element as a delimiter closes.
  const start = text.startsWith(previous.current) ? previous.current.length : 0
  const tail = start ? runs.current.slice(-6) : []
  if (text.length > start) tail.push({ at: start, value: text.slice(start) })
  useLayoutEffect(() => {
    previous.current = text
    runs.current = tail
  }, [text])
  return (
    <>
      {text.slice(0, tail[0]?.at ?? text.length)}
      {tail.map((x) => (
        <span className="thoughtRun" key={x.at}>
          {x.value}
        </span>
      ))}
    </>
  )
})
const liveComponents = Object.fromEntries(
  ['p', 'strong', 'em', 'li'].map((Tag) => [
    Tag,
    ({ node, children, ...props }) => (
      <Tag {...props}>
        {Children.map(children, (child) =>
          typeof child === 'string' ? <AnimatedText text={child} /> : child,
        )}
      </Tag>
    ),
  ]),
)

// CommonMark can leave **“引用”** literal between CJK characters. Work on
// unparsed text only so code, math and properly parsed emphasis stay intact.
function thoughtFormatting({ live }) {
  return (tree) => {
    function visit(node, last) {
      if (!node.children) return
      const output = []
      for (const [i, child] of node.children.entries()) {
        const end = last && i === node.children.length - 1
        if (child.type !== 'text' || !child.value.includes('**')) {
          visit(child, end)
          output.push(child)
          continue
        }
        const value = child.value
        const plain = (value) => ({ type: 'text', value })
        const bold = (value) => ({ type: 'strong', children: [plain(value)] })
        let pos = 0
        for (const m of value.matchAll(/\*\*([^*\n]+?)\*\*/g)) {
          if (m.index > pos) output.push(plain(value.slice(pos, m.index)))
          output.push(bold(m[1]))
          pos = m.index + m[0].length
        }
        const rest = value.slice(pos)
        const partial = live && end && /\*\*([^\s*][^*\n]*)?\*?$/.exec(rest)
        if (partial) {
          if (partial.index) output.push(plain(rest.slice(0, partial.index)))
          if (partial[1]) output.push(bold(partial[1]))
        } else if (rest) output.push(plain(rest))
      }
      node.children = output
    }
    visit(tree, true)
  }
}
const ThoughtText = memo(function ThoughtText({ text, live }) {
  return (
    <div className="traceStep traceProse">
      <Boundary fallback={<div className="plain">{text}</div>}>
        <Prose
          value={normalizeReply(text)}
          overrides={live ? liveComponents : undefined}
          extraRemark={[thoughtFormatting, { live }]}
        />
      </Boundary>
    </div>
  )
})
export function Thought({ m, active }) {
  const [open, setOpen] = useState(null)
  const [overflow, setOverflow] = useState(false)
  const section = useRef(null),
    body = useRef(null),
    anchor = useRef(null)
  const thinking = !!m.reason || !!(active && m.anticipating)
  const peek = thinking && active && open === null
  const full = !thinking || open === true
  const steps = full || peek ? timeline(m) : []
  useLayoutEffect(() => {
    if (anchor.current != null) {
      const root = section.current
      const scroll = root.closest('.scroll')
      if (scroll) scroll.scrollTop += root.getBoundingClientRect().top - anchor.current
      anchor.current = null
    }
    const box = body.current
    if (!box) return
    if (!peek) {
      box.scrollTop = 0
      return
    }
    box.scrollTop = box.scrollHeight
    setOverflow(box.scrollHeight > box.clientHeight + 1)
  }, [m.reason, m.webEvents?.length, m.sources?.length, peek, full])
  function toggle(e) {
    if (full) anchor.current = e.currentTarget.getBoundingClientRect().top
    setOpen(!full)
  }
  return (
    <div ref={section} className="thought">
      {thinking && (
        <button className="thoughtHead" aria-expanded={full} onClick={toggle}>
          <span className={active ? 'thinkingNow' : ''}>
            {active ? tr('正在思考') : tr('已思考')}
            {!active && m.elapsed ? tr('（用时 ') + m.elapsed + tr(' 秒）') : ''}
          </span>
          {peek ? overflow && <ChevronsUpDown size={16} /> : <ChevronRight size={18} />}
          {!peek && !full && !!m.sources?.length && <Sites refs={m.sources} />}
        </button>
      )}
      {(full || peek) && (
        <div
          className={'traceBody' + (peek ? ' peek' : '') + (peek && overflow ? ' clipped' : '')}
          ref={body}
        >
          {steps.map((item, i) =>
            item.kind === 'text' ? (
              <ThoughtText key={item.key} live={active && i === steps.length - 1} text={item.value} />
            ) : (
              <Activity
                key={item.key}
                item={item}
                sources={m.sources}
                expand={() => {
                  if (peek) setOpen(true)
                }}
              />
            ),
          )}
        </div>
      )}
    </div>
  )
}
