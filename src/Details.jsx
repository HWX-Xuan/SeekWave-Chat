import { tr } from './locale'
import { useRef, useState } from 'react'
import { ChevronDown, Crop, Check, X, Coins } from 'lucide-react'
import { price } from './round'
export function Thought({ m, active }) {
  const [open, set] = useState(null)
  const preview = active && open === null
  return (
    <div className="thought">
      <button aria-expanded={!!open} onClick={() => set(!open)}>
        {active ? tr('正在思考') : tr('已思考')}
        {!active && m.elapsed ? tr('（用时 ') + m.elapsed + tr(' 秒）') : ''}
        <ChevronDown size={16} />
      </button>
      {(preview || open) && (
        <div className={'reason ' + (preview ? 'peek' : '')}>
          <div>{preview ? m.reason.slice(-360) : m.reason}</div>
        </div>
      )}
    </div>
  )
}
export function Bill({ m }) {
  const bill = price(m)
  if (!bill) return <p>{tr('这条消息没有 API 用量记录，无法估算。')}</p>
  return (
    <div className="bill">
      <h3>
        <Coins size={19} />
        {tr('本轮预估费用')}{' '}
        <strong>
          {bill.total.toFixed(8).replace(/0+$/, '').replace(/\.$/, '')} {tr('元')}
        </strong>
      </h3>
      <p>
        {tr('按「')}
        {bill.peak ? tr('高峰') : tr('空闲')}
        {tr('时段」Flash 价格估算')}
        {!m.sentAt ? tr('（无请求时间，采用空闲价）') : ''}
      </p>
      <div>
        {bill.rows.map(([name, n, p, call]) => (
          <section key={tr(name)}>
            <b>{tr(name)}</b>
            <div>
              {tr('单价')}{' '}
              <span>
                {p} {tr('元 /')} {call ? tr('次') : tr('百万 tokens')}
              </span>
            </div>
            <div>
              {tr('用量')}{' '}
              <span>
                {n} {call ? tr('次') : 'tokens'}
              </span>
            </div>
            <div>
              {tr('金额')}{' '}
              <span>
                {((n * p) / (call ? 1 : 1e6)).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')}{' '}
                {tr('元')}
              </span>
            </div>
          </section>
        ))}
      </div>
      <p>
        {tr('截至本轮，上下文已用约')} {bill.percent}%
      </p>
      <small>{tr('估算按北京时间工作日计算，未扣除节假日优惠或赠送余额。以官方账单为准。')}</small>
    </div>
  )
}
export function Cropper({ src, close, save }) {
  const ref = useRef(),
    grab = useRef()
  const [crop, set] = useState(false),
    [r, rect] = useState([0.08, 0.08, 0.92, 0.92])
  function drag(e) {
    const g = grab.current
    if (!g || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const dx = (e.clientX - g.x) / ref.current.width,
      dy = (e.clientY - g.y) / ref.current.height
    const [l, t, h, b] = g.r,
      cap = (v, a, b) => Math.min(b, Math.max(a, v))
    if (!g.corner) {
      const x = cap(dx, -l, 1 - h),
        y = cap(dy, -t, 1 - b)
      rect([l + x, t + y, h + x, b + y])
    } else {
      const left = g.corner.includes('l'),
        top = g.corner.includes('t')
      rect([
        left ? cap(l + dx, 0, h - 0.05) : l,
        top ? cap(t + dy, 0, b - 0.05) : t,
        left ? h : cap(h + dx, l + 0.05, 1),
        top ? b : cap(b + dy, t + 0.05, 1),
      ])
    }
  }
  function done() {
    const img = ref.current,
      w = img.naturalWidth,
      h = img.naturalHeight,
      c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w * (r[2] - r[0])))
    c.height = Math.max(1, Math.round(h * (r[3] - r[1])))
    c.getContext('2d').drawImage(img, w * r[0], h * r[1], c.width, c.height, 0, 0, c.width, c.height)
    save(c.toDataURL('image/jpeg', 0.93))
  }
  return (
    <section className="cropper" role="dialog" aria-label={tr('图片预览')}>
      <button aria-label={tr('关闭预览')} onClick={close}>
        <X />
      </button>
      <div>
        <img ref={ref} src={src} alt={tr('待发送图片')} draggable="false" />
        {crop && (
          <div
            className="cropZone"
            style={{
              inset:
                r[1] * 100 + '% ' + (1 - r[2]) * 100 + '% ' + (1 - r[3]) * 100 + '% ' + r[0] * 100 + '%',
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              grab.current = { corner: e.target.dataset.corner, r, x: e.clientX, y: e.clientY }
            }}
            onPointerMove={drag}
          >
            {['tl', 'tr', 'bl', 'br'].map((k) => (
              <i
                key={k}
                data-corner={k}
                style={{ left: k[1] == 'l' ? 0 : '100%', top: k[0] == 't' ? 0 : '100%' }}
              />
            ))}
          </div>
        )}
      </div>
      <footer>
        {crop ? (
          <>
            <button onClick={() => rect([0, 0, 1, 1])}>{tr('重置')}</button>
            <button onClick={done}>
              <Check />
              {tr('完成裁剪')}
            </button>
          </>
        ) : (
          <button onClick={() => set(true)}>
            <Crop />
            {tr('裁剪')}
          </button>
        )}
      </footer>
    </section>
  )
}
