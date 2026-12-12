import { delta, failures } from './model'
import { uid } from './history'
export const native = window.Mobile
let memoryKey = ''
export const configured = () => (native ? native.configured() : !!memoryKey)
export function saveKey(s) {
  if (native) return native.saveKey(s)
  memoryKey = s
  return true
}
export function speak(s) {
  if (native) native.speak(s)
  else if (window.speechSynthesis) {
    speechSynthesis.cancel()
    if (s) speechSynthesis.speak(new SpeechSynthesisUtterance(s))
  } else window.notice('此设备不支持朗读')
}
window.openLink = (url) => {
  if (!/^https:\/\//.test(url)) return
  if (native) native.open(url)
  else window.open(url, '_blank', 'noreferrer,noopener')
}
export function download(rows) {
  const data = JSON.stringify({ format: 'seekwave-v1', conversations: rows })
  if (native) return native.exportData(data)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  a.download = 'SeekWave.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export async function compress(file) {
  const img = await createImageBitmap(file),
    scale = Math.min(1, 1500 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, img.width * scale)
  canvas.height = Math.max(1, img.height * scale)
  const c = canvas.getContext('2d')
  c.fillStyle = 'white'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  return canvas.toDataURL('image/jpeg', 0.83)
}
const jobs = new Map()
window.receive = (id, type, data) => {
  if (type === 'photo') window.cameraPhoto?.(data)
  else if (type === 'voice') window.dictate?.(data)
  else jobs.get(id)?.(type, data)
}
export function chat(body, onDelta, onFinish) {
  const id = uid(),
    ctrl = new AbortController()
  function finish(error, stop = false) {
    if (!jobs.delete(id)) return
    if (stop) {
      ctrl.abort()
      native?.stop(id)
    }
    onFinish(error)
  }
  function event(type, data) {
    if (!jobs.has(id)) return
    if (type === 'error') return finish(failures[data] || '连接中断，请检查网络后重试')
    try {
      const part = delta(data)
      if (part?.done) finish()
      else if (part) onDelta(part)
    } catch (e) {
      finish(e instanceof SyntaxError ? '收到无法识别的响应' : e.message, true)
    }
  }
  jobs.set(id, event)
  const payload = JSON.stringify(body)
  if (native) native.chat(id, payload)
  else
    (async () => {
      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        redirect: 'error',
        headers: { Authorization: 'Bearer ' + memoryKey, 'Content-Type': 'application/json' },
        body: payload,
        signal: ctrl.signal,
      })
      if (!res.ok) return event('error', res.status)
      const reader = res.body.getReader(),
        decoder = new TextDecoder()
      let buf = ''
      while (jobs.has(id)) {
        const { done, value } = await reader.read()
        buf += decoder.decode(value, { stream: !done })
        const lines = buf.split(/\r?\n/)
        buf = lines.pop()
        lines.forEach((s) => event('line', s))
        if (done) {
          event('line', buf)
          event('error', 'interrupted')
          return
        }
      }
      await reader.cancel()
    })().catch(() => event('error', 'network'))
  return () => finish('已停止生成', true)
}
