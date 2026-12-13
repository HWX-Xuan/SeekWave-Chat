import { tr } from './locale'
import { useState } from 'react'
const round = (x) => Math.round(x * 100) / 100
const defaults = [2, 1, 0, 2]
export default function Matrix({ node }) {
  const init = defaults.map((v, i) =>
    Number.isFinite(node.values?.[i]) && Math.abs(node.values[i]) <= 4 ? node.values[i] : v,
  )
  const [values, set] = useState(init)
  const [a, b, c, d] = values,
    det = round(a * d - b * c)
  const size = Math.max(3, ...values.map(Math.abs), Math.abs(a + b), Math.abs(c + d)),
    scale = 101 / size
  const point = (x, y) => [160 + x * scale, 117 - y * scale]
  const u = point(a, c),
    v = point(b, d)
  function move(e) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.ownerSVGElement.getScreenCTM().inverse(),
    )
    const clamp = (x) => Math.max(-4, Math.min(4, Math.round(x * 10) / 10))
    const x = clamp((p.x - 160) / scale),
      y = clamp((117 - p.y) / scale)
    set(e.currentTarget.dataset.axis === 'u' ? [x, b, y, d] : [a, x, c, y])
  }
  return (
    <section className="matrixLab">
      <header>
        <b>{tr('二阶矩阵 · 面积变换')}</b>
        <button onClick={() => set(init)}>{tr('复位')}</button>
      </header>
      <svg viewBox="0 0 320 234" aria-label={tr('两列向量围成的平行四边形')}>
        {Array.from({ length: 23 }, (_, i) => i - 11).map((i) => (
          <path
            key={i}
            stroke={i ? 'var(--line)' : 'var(--muted)'}
            strokeWidth={i ? 0.6 : 1}
            d={'M' + (160 + i * scale) + ' 0v234 M0 ' + (117 + i * scale) + 'h320'}
          />
        ))}
        <polygon
          points={[[160, 117], u, point(a + b, c + d), v].join(' ')}
          fill={det < 0 ? '#eb936f' : '#588cff'}
          fillOpacity=".21"
          stroke="var(--blue)"
          strokeDasharray="4 3"
        />
        {[u, v].map(([x, y], i) => (
          <g key={i} fill={i ? '#23be9b' : '#578bff'}>
            <path d={'M160 117 L' + x + ' ' + y} stroke={i ? '#23be9b' : '#578bff'} strokeWidth="2.6" />
            <circle cx={x} cy={y} r="6" />
            <circle
              data-axis={i ? 'v' : 'u'}
              cx={x}
              cy={y}
              r="17"
              fill="transparent"
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={move}
            />
          </g>
        ))}
      </svg>
      <div>
        <strong>det A = {det}</strong>
        <span>
          {tr('面积')} {Math.abs(det)} · {det === 0 ? tr('共线') : det < 0 ? tr('反向') : tr('正向')}
        </span>
      </div>
      <small>{tr('拖动端点或调节矩阵元素')}</small>
      <section>
        {values.map((n, i) => (
          <label key={i}>
            {'abcd'[i]}{' '}
            <input
              type="range"
              min="-4"
              max="4"
              step=".1"
              value={n}
              onChange={(e) => set(values.map((old, k) => (k === i ? +e.target.value : old)))}
            />
            {n}
          </label>
        ))}
      </section>
    </section>
  )
}
