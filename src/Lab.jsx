import { tr } from './locale'
import { useState, useMemo, useRef, useEffect } from 'react'
import { Pause, Play, RotateCcw, ChevronRight, ChevronLeft } from 'lucide-react'
const bound = (v, min, max, init) => Math.max(min, Math.min(max, Math.round(+v || init)))
function gear(teeth) {
  const radius = teeth / 2
  const points = []
  for (let i = 0; i < teeth; i++)
    for (const [t, h] of [
      [-0.5, -0.6],
      [-0.32, -0.6],
      [-0.15, 0.5],
      [0.15, 0.5],
      [0.32, -0.6],
    ]) {
      const angle = (2 * Math.PI * (i + t)) / teeth
      points.push([(radius + h) * Math.cos(angle), (radius + h) * Math.sin(angle)].join(','))
    }
  return points.join(' ')
}
function Gear({ x, n, shade, r }) {
  const points = useMemo(() => gear(n), [n])
  return (
    <g transform={'translate(' + x + ' 0)'} style={{ color: shade }}>
      <polygon
        ref={r}
        points={points}
        stroke="currentColor"
        strokeWidth=".18"
        fill="currentColor"
        fillOpacity=".19"
      />
      <circle r={n * 0.31} stroke="currentColor" strokeDasharray="1 1" strokeWidth=".15" fill="none" />
      <circle r=".85" fill="currentColor" />
      <text y={n * 0.19} fontSize={n * 0.11} textAnchor="middle" fill="currentColor">
        {n} {tr('齿')}
      </text>
    </g>
  )
}
function NumberField({ v, set, min, max, k }) {
  const [draft, type] = useState(null)
  function commit() {
    if (draft !== null) set(bound(draft, min, max, v))
    type(null)
  }
  return (
    <input
      aria-label={k}
      type="number"
      {...{ min, max }}
      value={draft ?? v}
      onChange={(e) => {
        type(e.target.value)
        if (e.target.value >= min && e.target.value <= max) set(Math.round(+e.target.value))
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.target.blur()
      }}
      onFocus={(e) => e.target.select()}
    />
  )
}
function Gears({ node }) {
  const [a, A] = useState(bound(node.driver, 10, 80, 24)),
    [b, B] = useState(bound(node.driven, 10, 80, 48))
  const [rpm, R] = useState(bound(node.rpm, 1, 120, 12)),
    [run, play] = useState(false),
    [step, next] = useState(0)
  const angle = useRef(0),
    left = useRef(),
    right = useRef()
  useEffect(() => {
    let last = performance.now(),
      id
    function frame(now) {
      if (run) angle.current = (angle.current + Math.min(50, now - last) * 0.006 * rpm) % (360 * b)
      last = now
      left.current?.setAttribute('transform', 'rotate(' + angle.current + ')')
      right.current?.setAttribute(
        'transform',
        'rotate(' + (180 + 180 / b - (angle.current * a) / b) + ')',
      )
      if (run) id = requestAnimationFrame(frame)
    }
    frame(last)
    return () => cancelAnimationFrame(id)
  }, [a, b, run, rpm])
  const w = a + b + 5,
    h = Math.max(a, b) + 6
  return (
    <section className="lab">
      <div className="graphTitle">
        {tr('齿轮传动')}
        <button onClick={() => play(!run)} aria-label={run ? tr('暂停传动') : tr('播放传动')}>
          {run ? <Pause /> : <Play />}
        </button>
      </div>
      <svg
        role="img"
        aria-label={tr('一对反向转动的外啮合齿轮')}
        viewBox={[-w / 2, -h / 2, w, h].join(' ')}
      >
        <Gear x={-b / 2} n={a} shade="#689fff" r={left} />
        <Gear x={a / 2} n={b} shade="#32c49c" r={right} />
      </svg>
      {[
        [tr('主动轮齿数'), a, A, 10, 80],
        [tr('从动轮齿数'), b, B, 10, 80],
        [tr('输入转速'), rpm, R, 1, 120],
      ].map(([k, v, set, min, max]) => (
        <label key={k} className="slider">
          {k}
          <input type="range" {...{ min, max }} value={v} onChange={(e) => set(+e.target.value)} />
          <NumberField {...{ v, set, min, max, k }} />
        </label>
      ))}
      <div className="labResult">
        {tr('输出转速')} <b>{+((rpm * a) / b).toFixed(2)} rpm</b>
      </div>
      <p>
        {
          [
            tr('观察方向 · 点播放，两轮的转动方向相反。'),
            tr('调节齿数 · 保持输入转速，增大从动轮的齿数。'),
            tr('验证结果 · 输出转速等于输入转速乘以主动轮与从动轮的齿数比。'),
          ][step]
        }
      </p>
      <div className="links">
        <button disabled={!step} onClick={() => next(step - 1)}>
          <ChevronLeft />
          {tr('上一步')}
        </button>
        {step + 1} / 3
        <button disabled={step === 2} onClick={() => next(step + 1)}>
          {tr('下一步')}
          <ChevronRight />
        </button>
      </div>
    </section>
  )
}
function Match({ pairs }) {
  const shuffle = () =>
    pairs
      .flatMap((pair, i) => pair.map((label, j) => ({ label, id: i * 2 + j, group: i })))
      .map((p) => ({ ...p, rank: Math.random() }))
      .sort((a, b) => a.rank - b.rank)
  const [cards, mix] = useState(shuffle),
    [selected, pick] = useState([]),
    [done, mark] = useState([]),
    [moves, move] = useState(0)
  useEffect(() => {
    if (selected.length !== 2) return
    const id = setTimeout(() => {
      if (selected[0].group === selected[1].group) mark((old) => [...old, selected[0].group])
      pick([])
    }, 550)
    return () => clearTimeout(id)
  }, [selected])
  return (
    <section className="lab">
      <div className="graphTitle">
        {tr('配对练习 ·')} {done.length} / {pairs.length}
        <button
          aria-label={tr('重新开始')}
          onClick={() => {
            mix(shuffle())
            mark([])
            pick([])
            move(0)
          }}
        >
          <RotateCcw />
        </button>
      </div>
      <div className="pairs">
        {cards.map((c) => (
          <button
            key={c.id}
            disabled={selected.length === 2 || selected.includes(c) || done.includes(c.group)}
            className={done.includes(c.group) ? 'solved' : selected.includes(c) ? 'pick' : ''}
            onClick={() => {
              if (selected.length) move(moves + 1)
              pick([...selected, c])
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p>
        {done.length === pairs.length
          ? tr('完成！共尝试 ') + moves + tr(' 次。')
          : tr('点选两个相互匹配的词语。')}
      </p>
    </section>
  )
}
import Matrix from './Matrix'
export function special(data) {
  const n = data?.items?.length === 1 && data.items[0]
  if (
    n?.type === 'matrix2' ||
    (n?.type === 'plot' &&
      /行列式|determinant/i.test(n.title) &&
      n.series?.length === 2 &&
      n.series.every((s) => /^[a-d]$/.test(s.expr)))
  )
    return <Matrix node={n} />
  if (n?.type === 'gears') return <Gears node={n} />
  if (
    n?.type === 'match' &&
    Array.isArray(n.pairs) &&
    n.pairs.length >= 2 &&
    n.pairs.length <= 8 &&
    n.pairs.every(
      (p) =>
        Array.isArray(p) && p.length === 2 && p.every((s) => typeof s === 'string' && s.length <= 40),
    )
  )
    return <Match pairs={n.pairs} />
}
