import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronsUpDown, ChevronRight, Search, FileText, FileSearch, Link2 } from 'lucide-react'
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
function Prose({ text, live }) {
  const last = useRef(0)
  const runs = useRef([])
  const start = last.current
  const tail = live ? runs.current.slice(text.length > start ? -6 : 0) : []
  if (live && text.length > start) tail.push({ at: start, value: text.slice(start) })
  useLayoutEffect(() => {
    last.current = text.length
    runs.current = tail
  }, [text, live])
  return (
    <div className="traceStep traceProse">
      {text.slice(0, tail[0]?.at ?? text.length)}
      {tail.map((x) => (
        <span key={x.at}>{x.value}</span>
      ))}
    </div>
  )
}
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
              <Prose key={item.key} live={active && i === steps.length - 1} text={item.value} />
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
