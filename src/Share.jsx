import { tr } from './locale'
import { useState, useEffect, useRef, useMemo } from 'react'
import { Copy, Image, Share2, X, Check, Download } from 'lucide-react'
import { writeClipboard } from './primitives'
import { native } from './transport'
import { plainReply } from './plain'
import { renderPng } from './Print'
function summarize(m) {
  if (m.role === 'user') return m.content + (m.image || m.images?.length ? '\n' + tr('[图片]') : '')
  return plainReply(m.content, tr)
}
export function groupsOf(messages) {
  const groups = []
  for (const m of messages) {
    if (!groups.length || m.role === 'user') groups.push([])
    groups.at(-1).push(m)
  }
  return groups
}
function textPng(messages, readable) {
  const c = document.createElement('canvas'),
    p = c.getContext('2d')
  c.width = 750
  p.font = '27px sans-serif'
  let y = 120
  const layouts = messages.map((m) => {
    const user = m.role === 'user',
      lines = []
    for (const paragraph of readable(m).split('\n')) {
      let row = '',
        width = 0
      for (const char of paragraph) {
        const n = p.measureText(char).width
        if (width + n > (user ? 535 : 650)) {
          lines.push(row)
          row = ''
          width = 0
        }
        row += char
        width += n
      }
      lines.push(row)
    }
    const w = Math.max(...lines.map((l) => p.measureText(l).width), 15) + 50
    const block = { y, user, lines, w, h: lines.length * 43 + (user ? 24 : 0) }
    y += block.h + 25
    if (y > 12300) throw Error(tr('内容过长，请减少选择的对话组'))
    return block
  })
  c.height = y + 118
  p.fillStyle = 'white'
  p.fillRect(0, 0, c.width, c.height)
  p.textBaseline = 'top'
  p.fillStyle = '#4e72ef'
  p.font = 'bold 32px sans-serif'
  p.fillText('SeekWave Chat', 45, 42)
  p.font = '27px sans-serif'
  for (const { y, user, lines, w, h } of layouts) {
    if (user) {
      p.fillStyle = '#eef2fc'
      p.beginPath()
      p.roundRect(705 - w, y, w, h, 20)
      p.fill()
    }
    p.fillStyle = '#20232c'
    lines.forEach((line, i) => p.fillText(line, user ? 730 - w : 45, y + (user ? 19 : 6) + i * 43))
  }
  p.fillStyle = '#e2e6ef'
  p.fillRect(45, y, 660, 1)
  p.fillStyle = '#333946'
  p.font = 'bold 22px sans-serif'
  p.fillText('SeekWave Chat', 45, y + 22)
  p.fillStyle = '#82899a'
  p.font = '20px sans-serif'
  p.fillText(tr('内容由 AI 生成，请仔细甄别'), 45, y + 59)
  return c.toDataURL('image/png')
}
export function Share({ messages, start, exit }) {
  const groups = groupsOf(messages)
  const summaries = useMemo(
    () => new Map(messages.map((m) => [m, summarize(m)])),
    [messages, document.documentElement.lang],
  )
  const readable = (m) => summaries.get(m)
  const [ids, set] = useState(() => [groups.findIndex((g) => g.some((m) => m.id === start))])
  const [url, preview] = useState('')
  const [making, setMaking] = useState(false)
  async function generate() {
    if (making || !included.length) return
    setMaking(true)
    try {
      try {
        preview(await renderPng(included, readable))
      } catch (e) {
        if (e instanceof RangeError) throw e
        preview(textPng(included, readable))
        window.notice(tr('当前设备使用文字版长图'))
      }
    } catch (e) {
      window.notice(e.message)
    } finally {
      setMaking(false)
    }
  }
  const focus = useRef()
  const included = groups.filter((g, i) => ids.includes(i)).flat()
  const text = () =>
    included
      .map((m) => (m.role === 'user' ? tr('我') : 'SeekWave Chat') + '\n' + readable(m))
      .join('\n\n')
  useEffect(() => {
    focus.current?.scrollIntoView({ block: 'start' })
  }, [])
  useEffect(() => {
    window.closeShare = () => (url ? preview('') : exit())
    return () => delete window.closeShare
  }, [url])
  function save() {
    if (native) native.saveImage(url.split(',')[1])
    else {
      const a = document.createElement('a')
      a.href = url
      a.download = 'SeekWave.png'
      a.click()
    }
  }
  function share() {
    if (native) native.share(text())
    else if (navigator.share) navigator.share({ text: text() }).catch(() => {})
    else writeClipboard(text())
  }
  const count = tr('已选 ') + ids.length + tr(' 组')
  return (
    <div className="sharePage" role="dialog" aria-label={tr('分享对话')}>
      <div className="shareTop">
        {!url ? (
          <button onClick={() => set(ids.length === groups.length ? [] : groups.map((_, i) => i))}>
            <Mark checked={ids.length === groups.length} />
            {tr('全选')}
          </button>
        ) : (
          <strong>{tr('图片预览')}</strong>
        )}
        <span>{count}</span>
        <button aria-label={tr('关闭分享')} onClick={() => window.closeShare()}>
          <X />
        </button>
      </div>
      <div className="shareBody" key={url ? 'picture' : 'groups'}>
        {url ? (
          <img alt={tr('分享长图')} src={url} />
        ) : (
          groups.map((g, i) => (
            <div
              key={g[0].id}
              className="shareGroup"
              role="checkbox"
              aria-checked={ids.includes(i)}
              ref={g.some((m) => m.id === start) ? focus : null}
              onClick={() => set(ids.includes(i) ? ids.filter((n) => n !== i) : [...ids, i])}
            >
              <Mark checked={ids.includes(i)} />
              <div>
                {g.map((m) => (
                  <div className={m.role === 'user' ? 'shareUser' : 'shareReply'} key={m.id}>
                    {readable(m)}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
      <div className="shareBottom">
        {url ? (
          <button className="primary" onClick={save}>
            <Download />
            {tr('保存图片')}
          </button>
        ) : (
          <>
            <strong>{count}</strong>
            <div>
              <button disabled={making || !ids.length} onClick={generate}>
                <i>
                  <Image />
                </i>
                {making ? tr('正在生成…') : tr('生成图片')}
              </button>
              <button disabled={!ids.length} onClick={share}>
                <i>
                  <Share2 />
                </i>
                {tr('分享到应用')}
              </button>
              <button disabled={!ids.length} onClick={() => writeClipboard(text())}>
                <i>
                  <Copy />
                </i>
                {tr('复制文本')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
function Mark({ checked }) {
  return <span className={'mark ' + (checked ? 'marked' : '')}>{checked && <Check />}</span>
}
