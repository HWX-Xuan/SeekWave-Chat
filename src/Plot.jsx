import { tr } from './locale'
import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Maximize2, Minimize2, RotateCcw, Plus, Minus, Eye, EyeOff, Undo2 } from 'lucide-react'
import { compileMathExpr } from '../node_modules/@changfenhuang/dsh-genui/src/client/safe-math.ts'
const palette = ['#689fff', '#2fc597', '#f99d60', '#b89aff', '#ea7796']
const fmt = (x) => (Number.isFinite(x) ? String(+x.toPrecision(4)) : '—')
const clamp = (n) => Math.max(0.000001, Math.min(n, 1e8))
function ticks(lo, w) {
  const unit = 10 ** Math.floor(Math.log10(w / 4))
  const step = [1, 2, 5, 10].find((n) => n * unit >= w / 5) * unit
  return Array.from({ length: 7 }, (_, i) => (Math.ceil(lo / step) + i) * step).filter(
    (x) => x <= lo + w,
  )
}
export default function Plot({ node }) {
  const { series, xMin = -5, xMax = 5, yMin = -3, yMax = 3 } = node
  const start = [(xMax + xMin) / 2, (yMax + yMin) / 2, clamp(xMax - xMin), clamp(yMax - yMin)]
  const [view, set] = useState(start),
    [full, expand] = useState(false),
    [off, hide] = useState([]),
    [cursor, probe] = useState(null)
  const prev = useRef([]),
    touch = useRef(new Map())
  const params = useMemo(
    () => [...new Map(series.flatMap((s) => s.params || []).map((p) => [p.name, p])).values()],
    [series],
  )
  const [vars, change] = useState(() => Object.fromEntries(params.map((p) => [p.name, p.value])))
  const functions = useMemo(
    () =>
      series.map((s, i) => ({
        ...s,
        color: s.color || palette[i % 5],
        fn: compileMathExpr(s.expr, { vars }),
      })),
    [series, vars],
  )
  const [cx, cy, w, h] = view,
    H = full
      ? Math.round(
          (320 * Math.min(0.65 * window.innerHeight, Math.max(200, window.innerHeight - 260))) /
            (window.innerWidth - 24),
        )
      : 219,
    x0 = cx - w / 2,
    y0 = cy + h / 2
  const X = (x) => (320 * (x - x0)) / w,
    Y = (y) => (H * (y0 - y)) / h
  function remember() {
    prev.current = [...prev.current.slice(-15), view]
  }
  function zoom(a, b) {
    remember()
    set([cx, cy, clamp(w * a), clamp(h * b)])
  }
  function point(e) {
    const r = e.currentTarget.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  function geometry() {
    const [a, b] = touch.current.values()
    return b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])] : [...a, 0]
  }
  function down(e) {
    if (!touch.current.size) remember()
    e.currentTarget.setPointerCapture(e.pointerId)
    const pt = point(e)
    touch.current.set(e.pointerId, pt)
    probe(x0 + w * pt[0])
  }
  function move(e) {
    if (!touch.current.has(e.pointerId)) return
    const [u, v, d] = geometry()
    touch.current.set(e.pointerId, point(e))
    const [a, b, n] = geometry(),
      scale = d && n ? d / n : 1
    set(([x, y, s, t]) => [
      x + (u - 0.5) * s - (a - 0.5) * s * scale,
      y - (v - 0.5) * t + (b - 0.5) * t * scale,
      clamp(s * scale),
      clamp(t * scale),
    ])
    probe(null)
  }
  useEffect(() => {
    if (full) {
      window.closePlot = () => expand(false)
      return () => delete window.closePlot
    }
  }, [full])
  const paths = useMemo(
    () =>
      functions.map(({ fn }) => {
        if (!fn) return ''
        let d = '',
          last = NaN
        for (let i = 0; i <= 480; i++) {
          const y = Y(fn(x0 + (w * i) / 480))
          if (Number.isFinite(y) && Math.abs(y) < 1e5)
            d += (Math.abs(last - y) < H ? 'L' : 'M') + ((320 * i) / 480).toFixed(2) + ' ' + y.toFixed(2)
          last = y
        }
        return d
      }),
    [functions, ...view, H],
  )
  const body = (
    <section className={'graph ' + (full ? 'expanded' : '')}>
      <div className="graphTitle">
        {node.title || tr('函数图像')}
        <button aria-label={full ? tr('收起图像') : tr('放大图像')} onClick={() => expand(!full)}>
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div className="chart">
        <svg
          aria-label={tr('函数坐标系')}
          viewBox={'0 0 320 ' + H}
          preserveAspectRatio="none"
          onPointerDown={down}
          onPointerMove={move}
          onLostPointerCapture={(e) => touch.current.delete(e.pointerId)}
        >
          {ticks(x0, w).map((x) => (
            <g key={x}>
              <path className={x === 0 ? 'axis' : 'gridLine'} d={'M' + X(x) + ' 0v' + H} />
              <text x={X(x) + 3} y={Math.max(12, Math.min(Y(0) + 13, H - 5))}>
                {fmt(x)}
              </text>
            </g>
          ))}
          {ticks(y0 - h, h).map((y) => (
            <g key={y}>
              <path className={y === 0 ? 'axis' : 'gridLine'} d={'M0 ' + Y(y) + 'h320'} />
              {y !== 0 && (
                <text x={Math.max(3, Math.min(275, X(0) + 4))} y={Y(y) - 4}>
                  {fmt(y)}
                </text>
              )}
            </g>
          ))}
          {functions.map(({ color, fn }, i) =>
            off.includes(i) ? null : (
              <g key={i}>
                <path
                  d={paths[i]}
                  stroke={color}
                  strokeWidth="2.1"
                  vectorEffect="non-scaling-stroke"
                  fill="none"
                />
                {cursor !== null && fn && Number.isFinite(fn(cursor)) && (
                  <circle r={4} fill={color} cx={X(cursor)} cy={Y(fn(cursor))} />
                )}
              </g>
            ),
          )}
          {cursor !== null && (
            <path d={'M' + X(cursor) + ' 0v' + H} stroke="currentColor" strokeDasharray="3 4" />
          )}
        </svg>
      </div>
      <div className="graphTools">
        <button
          aria-label={tr('重置')}
          onClick={() => {
            remember()
            set(start)
            probe(null)
          }}
        >
          <RotateCcw />
        </button>
        <span />
        <button aria-label={tr('缩小')} onClick={() => zoom(1.4, 1.4)}>
          <Minus />
        </button>
        <button aria-label={tr('放大')} onClick={() => zoom(0.72, 0.72)}>
          <Plus />
        </button>
        <button onClick={() => zoom(0.72, 1)}>↔ X</button>
        <button onClick={() => zoom(1, 0.72)}>↕ Y</button>
        <button aria-label={tr('退回')} onClick={() => set(prev.current.pop() || start)}>
          <Undo2 />
        </button>
      </div>
      <div className="curves">
        {functions.map(({ expr, label, color, fn }, i) => (
          <button
            className={off.includes(i) ? 'muted' : ''}
            key={i}
            style={{ color }}
            onClick={() => hide(off.includes(i) ? off.filter((x) => x !== i) : [...off, i])}
          >
            {off.includes(i) ? <EyeOff /> : <Eye />}
            {label || expr}
            {!fn
              ? tr(' · 无法解析')
              : cursor !== null
                ? '  (' + fmt(cursor) + ', ' + fmt(fn(cursor)) + ')'
                : ''}
          </button>
        ))}
      </div>
      {params.map(({ name, min = -5, max = 5, step = 0.1 }) => (
        <label className="slider" key={name}>
          {name}
          <input
            type="range"
            {...{ min, max, step }}
            value={vars[name]}
            onChange={(e) => change({ ...vars, [name]: +e.target.value })}
          />
          <input
            type="number"
            aria-label={name}
            {...{ min, max, step }}
            value={vars[name]}
            onChange={(e) => change({ ...vars, [name]: e.target.value === '' ? '' : +e.target.value })}
            onBlur={() => change({ ...vars, [name]: Math.max(min, Math.min(max, +vars[name])) })}
          />
        </label>
      ))}
    </section>
  )
  return full ? createPortal(body, document.body) : body
}
