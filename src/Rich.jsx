import { tr } from './locale'
import { useState } from 'react'
import { CheckCircle2, Clock3, Circle } from 'lucide-react'
import { compileMathExpr } from '../node_modules/@changfenhuang/dsh-genui/src/client/safe-math.ts'
const color = (c) => (/^#[\da-f]{3,8}$/i.test(c) ? c : 'var(--blue)')
const svg = (x) => (typeof x === 'string' && /^\s*<svg[\s>]/i.test(x) ? x : x?.code || x?.svg)
export function svgSource(s) {
  if (
    typeof s !== 'string' ||
    s.length > 40000 ||
    /<!|<\?|<\s*(?:script|foreignObject|image|style|use|animate|set)\b|\bon\w+\s*=|href\s*=|url\(\s*[^#]/i.test(
      s,
    )
  )
    return
  const doc = new DOMParser().parseFromString(s, 'image/svg+xml')
  if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror')) return
  if (!doc.documentElement.namespaceURI) s = s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)
}
function Graphic({ code }) {
  const src = svgSource(code)
  return src ? (
    <img
      className="vector"
      src={src}
      alt={tr('示意图')}
      onClick={(e) => {
        if (!e.currentTarget.closest('button')) window.zoomImage(src)
      }}
    />
  ) : (
    <small>{tr('图形不可用')}</small>
  )
}
function Live({ n }) {
  const [value, set] = useState(Number(n.value ?? n.min ?? 0))
  const code = n.code.replace(/\{\{(.{1,80}?)\}\}/g, (_, expr) => {
    try {
      const f = compileMathExpr(expr.trim(), { vars: { value } })
      const x = f?.(value)
      return Number.isFinite(x) ? String(+x.toFixed(4)) : '0'
    } catch {
      return '0'
    }
  })
  return (
    <div className="live">
      <Graphic code={code} />
      <label>
        {n.label}{' '}
        <b>
          {value} {n.unit}
        </b>
        <input
          type="range"
          min={n.min ?? 0}
          max={n.max ?? 100}
          step={n.step || 1}
          value={value}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
    </div>
  )
}
function VisualQuiz({ n, cell }) {
  const [picked, select] = useState(-1)
  return (
    <div>
      <strong>{n.question}</strong>
      <div className="tiles answers">
        {n.options.map((o, i) => (
          <button key={i} className={picked === i ? 'chosen' : ''} onClick={() => select(i)}>
            {cell(o.svg || o.image)}
            {o.label}
          </button>
        ))}
      </div>
      {picked >= 0 && (
        <p>
          {n.options[picked].correct ? tr('回答正确') : tr('再想一想')}
          {n.explanation ? ' · ' + n.explanation : ''}
        </p>
      )}
    </div>
  )
}
export function custom(n) {
  return (
    n &&
    (n.type === 'grid' ||
      n.type === 'liveSvg' ||
      (n.type === 'progress' && n.color) ||
      (n.type === 'timeline' && n.items?.some?.((i) => i.status || i.icon)) ||
      (n.type === 'table' &&
        n.rows?.some?.((row) =>
          row?.some?.((x) => svg(x) || x?.type === 'image' || /^https:.*\.(png|jpe?g|webp)/i.test(x)),
        )) ||
      (n.type === 'quiz' && n.options?.some?.((o) => o.svg || o.image)))
  )
}
export function Rich({ n, children, Prose, Photo }) {
  const cell = (x) =>
    svg(x) ? (
      <Graphic code={svg(x)} />
    ) : x?.type === 'image' || /^https:/.test(x) ? (
      <Photo src={x.url || x.src || x} />
    ) : (
      <Prose value={String(x ?? '')} />
    )
  if (n.type === 'grid' || n.type === 'card')
    return (
      <section className="rich">
        <b>{n.title}</b>
        <div className={n.type === 'grid' ? 'tiles' : ''} style={{ '--cols': +n.columns === 3 ? 3 : 2 }}>
          {children}
        </div>
      </section>
    )
  if (n.type === 'table')
    return (
      <div className="table rich">
        <table>
          <thead>
            <tr>
              {n.columns.map((x, i) => (
                <th key={i}>{String(x)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {n.rows.map((r, i) => (
              <tr key={i}>
                {r.map((x, j) => (
                  <td key={j}>{cell(x)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  if (n.type === 'quiz') return <VisualQuiz n={n} cell={cell} />
  if (n.type === 'liveSvg') return <Live n={n} />
  if (n.type === 'timeline')
    return (
      <div>
        {n.items.map((x, i) => (
          <div className="stepLine" key={i}>
            {/done|check|success|complete/.test(x.status || x.icon) ? (
              <CheckCircle2 color="#22b876" />
            ) : /pending|clock|active/.test(x.status || x.icon) ? (
              <Clock3 color="#f79939" />
            ) : (
              <Circle size={14} />
            )}
            {[x.time, x.title, x.desc].filter(Boolean).join(' · ')}
          </div>
        ))}
      </div>
    )
  if (n.type === 'progress')
    return (
      <div className="meter">
        {n.label}
        <b>{n.valueLabel || n.value + '%'}</b>
        <div>
          <i style={{ width: Math.min(100, Math.max(0, n.value)) + '%', background: color(n.color) }} />
        </div>
      </div>
    )
}
