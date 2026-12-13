import { tr, applyLanguage, english } from './locale'
import { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Languages,
  Volume2,
  VolumeX,
  AudioLines,
  CirclePlus,
  GitBranch,
  Share2,
  Wallet,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Square,
  Settings2,
  Search,
  Ellipsis,
  ChevronRight,
  ChevronLeft,
  Camera,
  Image,
  Paperclip,
  FileInput,
  Download,
  KeyRound,
  Moon,
  Type,
  Trash2,
  Pin,
  PinOff,
  PenLine,
  Copy,
  RefreshCw,
  X,
  Sparkles,
  Check,
  Box,
  ChartSpline,
  GalleryVerticalEnd,
  BookOpen,
  Calculator,
  ClipboardList,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  StopCircle,
} from 'lucide-react'
import { Answer, Photo } from './Cards'
import { writeClipboard } from './primitives'
import { fresh, openHistory, parseBackup, uniqueChats, save, uid } from './history'
import { configured, saveKey, native, chat, compress, download, speak } from './transport'
import { pics, replaceTurn, switchTurn } from './round'
import { recordWeb, webPlan } from './web'
import { Thought } from './Thought'
import { Bill, Cropper } from './Details'
import { request } from './model'
import { getDemos } from './demos'
import { Modes, Usage, Toggle, Balance, useUpdates, version } from './Controls'
import { Share } from './Share'
import { plainReply } from './plain'
import './style.css'
import './print.css'
import './mobile.css'
import './next.css'
import './thought.css'

const Logo = () => (
  <svg className="logo" viewBox="18 22 72 66" aria-label="SeekWave Chat">
    <path fill="#6487ff" d="M22 63C38 15 57 83 85 32C70 94 48 29 22 63Z" />
    <path fill="#96bdff" d="M28 77C45 42 61 93 83 53C69 100 47 53 28 77Z" />
  </svg>
)
function Icon({ name, go, children, cl = '' }) {
  return (
    <button className={'icon ' + cl} aria-label={tr(name)} onClick={go}>
      {children}
    </button>
  )
}
function Row({ icon: Pic, title, detail, go, danger }) {
  return (
    <button className={'row ' + (danger ? 'danger' : '')} onClick={go}>
      {Pic && <Pic />}
      <span>{tr(title)}</span>
      {tr(detail)}
      <ChevronRight />
    </button>
  )
}
function usePref(name, fallback) {
  const [v, set] = useState(() => JSON.parse(localStorage.getItem(name) ?? 'null') ?? fallback)
  return [
    v,
    (x) => {
      set(x)
      localStorage.setItem(name, JSON.stringify(x))
    },
  ]
}
const now = new Date().setHours(0, 0, 0, 0)
function group(c) {
  return c.pinned
    ? '置顶'
    : c.time >= now
      ? '今天'
      : c.time >= now - 86400000
        ? '昨天'
        : c.time >= now - 604800000
          ? '过去 7 天'
          : '更早'
}
const clean = (s) => plainReply(s, tr)
function App() {
  const [locale, pickLocale] = useState(localStorage.uiLanguage || 'zh')
  const [lang, setLang] = useState(() => applyLanguage(locale))
  const localeOptions = { zh: '简体中文', en: 'English', system: tr('跟随系统') }
  function changeLanguage(value) {
    localStorage.uiLanguage = value
    pickLocale(value)
    setLang(applyLanguage(value))
  }
  useEffect(() => {
    const refresh = () => {
      if (locale === 'system') setLang(applyLanguage(locale))
    }
    window.addEventListener('languagechange', refresh)
    return () => window.removeEventListener('languagechange', refresh)
  }, [locale])
  const [rows, list] = useState([]),
    [current, choose] = useState(fresh),
    [loaded, ready] = useState(false)
  const [input, type] = useState(''),
    [image, picture] = useState([]),
    [crop, setCrop] = useState(null),
    [bill, showBill] = useState(null),
    [loadingPhotos, loading] = useState(false),
    [effort, setEffort] = usePref('effort', localStorage.thinking === 'true' ? 0.75 : 0),
    [mode, setMode] = usePref('searchMode', 'off'),
    [standalone, setStandalone] = usePref('standaloneWeb', false),
    [frequency, setFrequency] = usePref('frequency', localStorage.gen === 'false' ? 'off' : 'natural'),
    [autoUpdate, setAutoUpdate] = usePref('autoUpdate', false),
    [usage, setUsage] = usePref('usage', false)
  const [menu, popup] = useState(''),
    [editing, edit] = useState(null),
    [sharing, share] = useState(null),
    [settingsOpen, settingsActive] = useState(false)
  const savedDraft = useRef(),
    pressed = useRef(),
    sheet = useRef(),
    leaving = useRef(false)
  const [auto, read] = usePref('read', false),
    [theme, skin] = usePref('theme', '深色'),
    [size, resize] = usePref('size', 16)
  const [drawer, slide] = useState(false),
    [panel, show] = useState(''),
    [term, search] = useState(''),
    [selected, select] = useState(null)
  const [busy, wait] = useState(false),
    [more, scrollMore] = useState(false),
    [notice, notify] = useState(''),
    [limit, extend] = useState(30)
  const [key, keyIn] = useState(''),
    [hasKey, connect] = useState(configured),
    [visible, reveal] = useState(false),
    [backups, preview] = useState(null)
  const [zoom, zoomImage] = useState(''),
    [scale, magnify] = useState(false),
    [licenses, license] = useState('')
  const box = useRef(),
    log = useRef(),
    timer = useRef(),
    stop = useRef(),
    stick = useRef(true),
    photos = useRef(),
    files = useRef(),
    imports = useRef(),
    start = useRef(),
    pending = useRef(false)
  const messages = current.messages
  const toast = useCallback((s) => {
    clearTimeout(timer.current)
    notify(s)
    timer.current = setTimeout(() => notify(''), 2600)
  }, [])
  const updates = useUpdates(autoUpdate, toast)
  window.notice = toast
  window.dictate = (text) => {
    show('')
    type((prev) => prev + text)
  }
  window.zoomImage = zoomImage
  window.cameraPhoto = (src) => picture((a) => (a.length < 600 ? [...a, src] : a))
  useEffect(() => {
    openHistory()
      .then((chats) => {
        list(chats)
        choose(chats.find((c) => c.id === localStorage.last) || fresh())
        ready(true)
      })
      .catch(() => toast(tr('本地数据库不可用，请检查存储权限和空间')))
  }, [])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    function paint() {
      document.body.toggleAttribute(
        'data-ds-dark-theme',
        theme === '深色' || (theme === '跟随系统' && mq.matches),
      )
    }
    paint()
    mq.addEventListener('change', paint)
    return () => mq.removeEventListener('change', paint)
  }, [theme])
  useEffect(() => {
    document.documentElement.style.fontSize = size + 'px'
  }, [size])
  useLayoutEffect(() => {
    const b = box.current
    b.style.height = 'auto'
    b.style.height = Math.min(145, b.scrollHeight) + 'px'
  }, [input, panel])
  function bottom() {
    log.current.scrollTop = log.current.scrollHeight
    scrollMore(false)
  }
  function updateArrow() {
    const el = log.current
    scrollMore(el.scrollHeight - el.clientHeight - el.scrollTop > 82)
  }
  useLayoutEffect(() => {
    if (stick.current) {
      stick.current = false
      if (current.demo) log.current.scrollTop = 0
      else bottom()
    }
    updateArrow()
  }, [current, busy])
  useEffect(() => {
    const observer = new ResizeObserver(updateArrow)
    observer.observe(log.current)
    observer.observe(log.current.firstElementChild)
    return () => observer.disconnect()
  }, [])
  function back() {
    if (!settingsOpen) return close()
    if (leaving.current) return
    leaving.current = true
    const page = sheet.current
    const finish = () => {
      if (panel === '设置') close()
      else {
        show('设置')
        keyIn('')
        reveal(false)
        preview(null)
      }
      leaving.current = false
    }
    if (!page || matchMedia('(prefers-reduced-motion:reduce)').matches) return finish()
    const anim = page.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], {
      duration: 225,
      easing: 'cubic-bezier(.22,.75,.28,1)',
      fill: 'forwards',
    })
    anim.onfinish = finish
  }
  function cancelEdit() {
    type(savedDraft.current?.text || '')
    picture(savedDraft.current?.image || [])
    edit(null)
  }
  function beginEdit(m) {
    if (busy) return toast(tr('请先停止生成'))
    notify('')
    if (!editing) savedDraft.current = { text: input, image }
    edit(m)
    type(m.content)
    picture(pics(m))
    box.current.focus()
    requestAnimationFrame(() => box.current.setSelectionRange(m.content.length, m.content.length))
  }
  function changeVersion(i, k) {
    if (busy) return toast(tr('请先停止生成'))
    const c = { ...current, messages: switchTurn(messages, i, k) }
    extend(Math.max(limit, c.messages.length - i + 2))
    choose(c)
    store(c)
  }
  function copiedPrefix(end) {
    return messages.slice(0, end).map(({ versions, ...m }) => ({ ...m, id: uid() }))
  }
  function fork(m) {
    if (busy) return toast(tr('请先停止生成'))
    const c = {
      ...fresh(),
      title: tr('分支 · ') + current.title,
      parent: current.id,
      messages: copiedPrefix(messages.indexOf(m) + 1),
    }
    store(c)
    navigate(c)
    toast(tr('已创建分支，原对话已保留'))
  }
  function close() {
    settingsActive(false)
    popup('')
    show('')
    keyIn('')
    reveal(false)
    pending.current = false
    preview(null)
  }
  window.goBack = () => {
    if (crop !== null) setCrop(null)
    else if (window.closeShare) window.closeShare()
    else if (menu) popup('')
    else if (window.closePlot) window.closePlot()
    else if (zoom) {
      zoomImage('')
      magnify(false)
    } else if (panel) back()
    else if (editing) cancelEdit()
    else if (drawer) slide(false)
    else return false
    return true
  }
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') window.goBack()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  function store(c) {
    list((old) => [c, ...old.filter((x) => x.id !== c.id)])
    save([c]).catch(() => toast(tr('保存失败，请检查手机剩余空间')))
  }
  function navigate(c) {
    notify('')
    stop.current?.()
    speak('')
    choose(c)
    edit(null)
    share(null)
    type('')
    picture([])
    close()
    slide(false)
    search('')
    extend(30)
    localStorage.last = c.id
    stick.current = true
  }
  function send(text = input, img = image, retry = false, confirmed = false) {
    if (!loaded || stop.current) return
    text = text.trim()
    if (!text && !img.length) return
    if (loadingPhotos) return toast(tr('图片处理中，请稍候'))
    if (
      img.length > 600 ||
      img.reduce((n, s) => n + s.length + 90, 0) + new TextEncoder().encode(text).length >
        47 * 1024 * 1024
    )
      return toast(tr('本轮图片和文字过大，请分批发送'))
    if (!hasKey && !confirmed) {
      type(text)
      picture(img)
      pending.current = true
      show('连接 DeepSeek')
      return
    }
    const anchor = editing || retry
    const split = anchor ? messages.indexOf(anchor) : -1
    const user = { id: uid(), role: 'user', content: text, images: img.length ? img : undefined }
    const prior = split >= 0 ? replaceTurn(messages, split, user) : [...messages, user]
    const answer = {
      id: uid(),
      role: 'assistant',
      content: '',
      reason: '',
      anticipating: !!effort,
      sentAt: Date.now(),
      compact:
        frequency === 'natural' &&
        !/多[个张]|一组|几道|分别画|多道|[二三四五两2-9]道|[二三四五两2-9]张/.test(text),
    }
    const base = {
      ...current,
      demo: false,
      title: messages.length ? current.title : text.slice(0, 25) || tr('图片问答'),
      time: Date.now(),
    }
    let frame = 0,
      lastSave = Date.now()
    const snapshot = () => ({ ...base, messages: [...prior, { ...answer }] })
    function flush() {
      frame = 0
      const c = snapshot()
      choose(c)
      if (Date.now() - lastSave > 1800) {
        lastSave = Date.now()
        save([c]).catch(() => {})
      }
    }
    close()
    slide(false)
    type('')
    picture([])
    wait(true)
    edit(null)
    if (split >= 0) extend(30)
    stick.current = true
    box.current.blur()
    localStorage.last = base.id
    store({ ...base, messages: prior })
    flush()
    stop.current = chat(
      request(prior, effort, frequency, mode, lang),
      (part) => {
        answer.content += part.content || ''
        answer.reason += part.reason || ''
        recordWeb(answer, part)
        if ((answer.reason || answer.anticipating) && !answer.elapsed && answer.content)
          answer.elapsed = Math.max(1, Math.round((Date.now() - answer.sentAt) / 1000))
        if (part.usage) answer.usage = part.usage
        if (!frame) frame = setTimeout(flush, 48)
      },
      (error) => {
        clearTimeout(frame)
        stop.current = null
        delete answer.anticipating
        delete answer.stepOffsets
        for (const event of answer.webEvents || [])
          if (event.status === 'pending') event.status = 'failed'
        answer.error = error || (!answer.content ? tr('没有收到正文，请重试') : '')
        const c = snapshot()
        choose(c)
        store(c)
        wait(false)
        if (auto && !error) speak(clean(answer.content))
      },
      standalone === true ? webPlan(prior, mode) : undefined,
    )
  }
  const replyRef = useRef()
  replyRef.current = (msg, draft) => {
    if (draft || busy || input || image.length || editing) {
      type((old) => [old, msg].filter(Boolean).join('\n'))
      toast(tr('已填入输入框，确认后发送'))
      return
    }
    send(msg, [])
  }
  const reply = useCallback((...args) => replyRef.current(...args), [])
  function demo(i) {
    const [title, q, a] = getDemos()[i]
    navigate({
      ...fresh(),
      title,
      demo: true,
      messages: [
        { id: uid(), role: 'user', content: q },
        { id: uid(), role: 'assistant', content: a },
      ],
    })
  }
  function modify(fields) {
    const row = { ...selected, ...fields }
    if (row.id === current.id) choose(row)
    store(row)
    close()
  }
  async function remove() {
    await save([], selected.id)
    const cache = JSON.parse(localStorage.getItem('dsh.genui.interaction') || 'null')
    if (cache?.order) {
      const ids = new Set(selected.messages.map((m) => m.id))
      cache.order = cache.order.filter((k) => {
        if (!ids.has(k.slice(0, k.lastIndexOf('-')))) return true
        delete cache.blocks[k]
        return false
      })
      localStorage.setItem('dsh.genui.interaction', JSON.stringify(cache))
    }
    list((old) => old.filter((x) => x.id !== selected.id))
    if (selected.id === current.id) navigate(fresh())
    close()
  }
  async function attach(e, what) {
    const selectedFiles = Array.from(e.target.files || [])
    const f = selectedFiles[0]
    e.target.value = ''
    if (!f) return
    try {
      if (what === 'import') {
        if (f.size > 64 * 1024 * 1024) throw Error(tr('备份文件超过 64 MB，请分批导入'))
        show('正在读取备份')
        const { chats, skipped } = parseBackup(new Uint8Array(await f.arrayBuffer()))
        const unique = uniqueChats(rows, chats)
        preview({ chats: unique, duplicates: chats.length - unique.length, skipped })
        show('导入预览')
      } else if (what === 'image') {
        close()
        loading(true)
        const batch = []
        let bytes = image.reduce((n, s) => n + s.length, 0)
        try {
          for (const file of selectedFiles) {
            if (batch.length + image.length >= 600) break
            try {
              const src = await compress(file)
              if (bytes + src.length > 47 * 1024 * 1024) break
              bytes += src.length
              batch.push(src)
            } catch {}
          }
          picture((old) => [...old, ...batch])
          if (batch.length !== selectedFiles.length)
            toast(tr('已添加 ') + batch.length + tr(' 张，其余图片超限或无法读取'))
        } finally {
          loading(false)
        }
      } else {
        if (f.size > 250000 || !/\.(txt|md|json|csv|log|py|js|ts|java|cpp|xml|html|css)$/i.test(f.name))
          throw Error(tr('支持 250 KB 以内的文本、代码或 CSV 文件'))
        const body = await f.text()
        type((old) => old + (english() ? '\nAttachment ' : '\n附件 ') + f.name + '\n' + body + '\n')
        close()
      }
    } catch (err) {
      close()
      toast(err.message || tr('文件无法读取'))
    }
  }
  async function restore() {
    try {
      await save(backups.chats)
      list((old) => [...backups.chats, ...old])
      toast(tr('已导入 ') + backups.chats.length + tr(' 个对话'))
      close()
      search('')
      slide(true)
    } catch {
      toast(tr('保存失败，没有导入任何会话'))
    }
  }
  function onKey() {
    const s = key.trim()
    if (!/^[!-~]{8,256}$/.test(s) || !saveKey(s)) return toast(tr('无法保存，请检查 API Key'))
    const go = pending.current
    connect(true)
    if (settingsOpen && !go) back()
    else close()
    slide(false)
    if (go) send(input, image, false, true)
    else toast(tr('已保存，下次对话时连接'))
  }
  const visibleRows = rows
    .filter(
      (c) =>
        !term ||
        c.title.toLowerCase().includes(term.toLowerCase()) ||
        c.messages.some((m) => m.content.toLowerCase().includes(term.toLowerCase())),
    )
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.time - a.time)
  const settings = () => {
    settingsActive(true)
    show('设置')
  }
  const askKey = () => show('连接 DeepSeek')
  const voice = () => {
    if (native) return native.listen()
    try {
      const s = new webkitSpeechRecognition()
      s.lang = 'zh-CN'
      s.onresult = (e) => window.dictate(e.results[0][0].transcript)
      s.onerror = () => toast(tr('语音服务不可用'))
      s.start()
    } catch {
      toast(tr('当前浏览器不支持语音输入'))
    }
  }
  const system = '跟随系统'
  return (
    <div
      className={'shell ' + (drawer ? 'open' : '')}
      onTouchStart={(e) => {
        start.current = e.touches.length === 1 ? e.touches[0] : null
      }}
      onTouchEnd={(e) => {
        if (
          settingsOpen &&
          start.current &&
          start.current.clientX < 60 &&
          e.changedTouches[0].clientX - start.current.clientX > 68
        ) {
          back()
          return
        }
        if (
          menu ||
          editing ||
          sharing ||
          zoom ||
          crop !== null ||
          panel ||
          !start.current ||
          e.target.closest(
            'input,textarea,canvas,.matrixLab svg,.graph,pre,.table,.katex,.photoStrip,.cropper,[role=tablist]',
          )
        )
          return
        const t = e.changedTouches[0],
          dx = t.clientX - start.current.clientX
        if (Math.abs(t.clientY - start.current.clientY) < 55) {
          if (dx > 65) slide(true)
          if (dx < -65 && drawer) slide(false)
        }
      }}
    >
      <aside inert={drawer ? undefined : ''}>
        <label className="search">
          <Search />
          <input
            placeholder={tr('搜索对话内容…')}
            value={term}
            onChange={(e) => search(e.target.value)}
          />
          {term && (
            <Icon name="清空搜索" go={() => search('')}>
              <X />
            </Icon>
          )}
        </label>
        <div className="history">
          {visibleRows.length === 0 && (
            <div className="noHistory">{term ? tr('没有匹配的对话') : tr('暂无历史对话')}</div>
          )}
          {visibleRows.map((c, i) => (
            <div key={c.id}>
              {(!i || group(c) !== group(visibleRows[i - 1])) && <small>{tr(group(c))}</small>}
              <div className={'historyLine ' + (current.id === c.id ? 'selected' : '')}>
                <button onClick={() => navigate(c)}>{c.title}</button>
                <Icon
                  name="管理对话"
                  go={() => {
                    if (busy) return toast(tr('请先停止生成'))
                    select(c)
                    show('管理对话')
                  }}
                >
                  <Ellipsis />
                </Icon>
              </div>
            </div>
          ))}
        </div>
        <button className="profile" onClick={settings}>
          <span>
            <Logo />
          </span>
          SeekWave Chat
          <Settings2 />
        </button>
      </aside>
      <main>
        <header>
          <Icon name="历史对话" go={() => slide(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round">
              <path d="M3 6h17M3 17h10" />
            </svg>
          </Icon>
          <div>
            {current.demo
              ? tr('离线示例')
              : messages.length
                ? current.title
                : !hasKey && (
                    <button
                      className="languageShortcut"
                      lang={lang === 'en' ? 'zh-CN' : 'en'}
                      onClick={() => changeLanguage(lang === 'en' ? 'zh' : 'en')}
                    >
                      <Languages size={16} />
                      {lang === 'en' ? '简体中文' : 'English'}
                    </button>
                  )}
          </div>
          <Icon
            name={auto ? tr('关闭自动朗读') : tr('开启自动朗读')}
            go={() => {
              read(!auto)
              speak('')
              toast(auto ? tr('已关闭朗读') : tr('将自动朗读新回复'))
            }}
          >
            {auto ? <Volume2 /> : <VolumeX />}
          </Icon>
          <Icon
            name="新对话"
            go={() => {
              if (!messages.length) {
                toast(tr('已经在新对话中'))
                return
              }
              navigate(fresh())
            }}
          >
            <CirclePlus />
          </Icon>
        </header>
        <div className="scroll" ref={log} onScroll={updateArrow}>
          <div className="transcript">
            {current.parent && rows.some((r) => r.id === current.parent) && (
              <button
                className="parentChat"
                onClick={() => navigate(rows.find((r) => r.id === current.parent))}
              >
                <ArrowLeft />
                {tr('返回原对话')}
              </button>
            )}
            {!messages.length && (
              <div className="welcome">
                <Logo />
                <h1>{rows.length ? tr('欢迎回来，想从哪里开始？') : tr('你好，我能帮什么忙吗？')}</h1>
                {!hasKey && (
                  <div className="welcomeBtns">
                    <button onClick={askKey}>{tr('连接 DeepSeek')}</button>
                    <span>·</span>
                    <button onClick={() => show('互动示例')}>{tr('体验交互卡片')}</button>
                  </div>
                )}
              </div>
            )}
            {messages.length > limit && (
              <button
                className="earlier"
                onClick={() => {
                  const h = log.current.scrollHeight
                  extend(limit + 30)
                  requestAnimationFrame(() => (log.current.scrollTop += log.current.scrollHeight - h))
                }}
              >
                {tr('查看更早消息')}
              </button>
            )}
            {messages.slice(-limit).map((m, i) => {
              const last = m === messages.at(-1),
                writing = busy && last
              const idx = messages.length - Math.min(messages.length, limit) + i
              if (m.role === 'user')
                return (
                  <div className="mine" key={m.id}>
                    <section className={pics(m).length > 1 ? 'gallery' : ''}>
                      {pics(m).map((src, n) => (
                        <Photo key={n} src={src} />
                      ))}
                    </section>
                    <div
                      className="userText"
                      onPointerDown={() => (pressed.current = Date.now())}
                      onClick={() => {
                        if (Date.now() - pressed.current > 420 || !window.getSelection().isCollapsed)
                          return
                        beginEdit(m)
                      }}
                    >
                      {m.content}
                    </div>
                    <section className="actions userActions">
                      {m.versions && (
                        <span className="versions">
                          <button
                            disabled={!m.versions.index}
                            aria-label={tr('上一版本')}
                            onClick={() => changeVersion(idx, m.versions.index - 1)}
                          >
                            <ChevronLeft />
                          </button>
                          {m.versions.index + 1} / {m.versions.paths.length}
                          <button
                            disabled={m.versions.index === m.versions.paths.length - 1}
                            aria-label={tr('下一版本')}
                            onClick={() => changeVersion(idx, m.versions.index + 1)}
                          >
                            <ChevronRight />
                          </button>
                        </span>
                      )}
                      <Icon name="复制问题" go={() => writeClipboard(m.content)}>
                        <Copy />
                      </Icon>
                      <Icon name="修改问题" go={() => beginEdit(m)}>
                        <PenLine />
                      </Icon>
                      <Icon name="从问题创建分支" go={() => fork(m)}>
                        <GitBranch />
                      </Icon>
                    </section>
                  </div>
                )
              const prev = messages[idx - 1]
              return (
                <article key={m.id} data-answer-id={m.id}>
                  {m.reason ||
                  m.webEvents?.length ||
                  m.sources?.length ||
                  (writing && m.anticipating) ? (
                    <Thought m={m} active={writing && !m.content} />
                  ) : (
                    !m.content && writing && <span className="pulse" />
                  )}
                  <Answer
                    key={lang}
                    compact={m.compact}
                    content={m.content}
                    id={m.id}
                    busy={writing}
                    reply={reply}
                  />
                  {m.error && (
                    <div className="error">
                      {tr(m.error)}
                      {m.error.includes('Key') && (
                        <button className="link" onClick={askKey}>
                          {' '}
                          {tr('更换')}
                        </button>
                      )}
                    </div>
                  )}
                  {!writing && (
                    <div className="actions">
                      {m.content && (
                        <>
                          <Icon name="复制回答" go={() => writeClipboard(plainReply(m.content, tr))}>
                            <Copy />
                          </Icon>
                          <Icon
                            name="朗读回答"
                            go={() => {
                              speak(clean(m.content))
                              toast(tr('点右侧按钮可停止朗读'))
                            }}
                          >
                            <Volume2 />
                          </Icon>
                          <Icon name="停止朗读" go={() => speak('')}>
                            <StopCircle />
                          </Icon>
                        </>
                      )}
                      {prev?.role === 'user' && (
                        <>
                          <Icon name="编辑上一轮" go={() => beginEdit(prev)}>
                            <PenLine />
                          </Icon>
                          {!current.demo && (
                            <Icon
                              name="重新生成"
                              go={() => {
                                if (!editing) send(prev.content, pics(prev), prev)
                              }}
                            >
                              <RefreshCw />
                            </Icon>
                          )}
                        </>
                      )}
                      <Icon name="创建分支" go={() => fork(m)}>
                        <GitBranch />
                      </Icon>
                      <Icon
                        name="本轮消耗额度"
                        go={() => {
                          showBill(m)
                          show('本轮消耗额度')
                        }}
                      >
                        <Wallet />
                      </Icon>
                      <Icon name="分享" go={() => share(m.id)}>
                        <Share2 />
                      </Icon>
                    </div>
                  )}
                  {!writing && usage && <Usage data={m.usage} />}
                </article>
              )
            })}
          </div>
        </div>
        {editing && <div className="editShade" onClick={cancelEdit} />}
        <footer className={editing ? 'editing' : ''}>
          {more && !editing && (
            <Icon cl="down" name="回到底部" go={bottom}>
              <ArrowDown />
            </Icon>
          )}
          {editing?.content && (
            <div className="mine editOriginal">
              <div>{editing.content}</div>
            </div>
          )}
          <div className="composer">
            {editing && (
              <div className="editTitle">
                {tr('修改输入')}
                <Icon name="取消修改" go={cancelEdit}>
                  <X />
                </Icon>
              </div>
            )}
            {loadingPhotos && <small>{tr('正在处理图片…')}</small>}
            {!!image.length && (
              <div className="photoStrip">
                {image.map((src, i) => (
                  <div className="pending" key={i}>
                    <img
                      className="pic"
                      src={src}
                      alt={tr('预览图片 ') + (i + 1)}
                      onClick={() => setCrop(i)}
                    />
                    <Icon name="移除图片" go={() => picture((a) => a.filter((_, k) => k !== i))}>
                      <X />
                    </Icon>
                  </div>
                ))}
              </div>
            )}
            <textarea
              aria-label={tr('消息')}
              ref={box}
              placeholder={tr('发消息或使用语音')}
              rows="1"
              value={input}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (
                  !e.nativeEvent.isComposing &&
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  (!native || e.ctrlKey)
                ) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <div className="options">
              <Modes {...{ effort, setEffort, mode, setMode, standalone, setStandalone, menu, popup }} />
              <span />
              <Icon name="更多" go={() => show('更多')}>
                <CirclePlus />
              </Icon>
              {busy ? (
                <Icon cl="submit" name="停止生成" go={() => stop.current?.()}>
                  <Square fill="currentColor" />
                </Icon>
              ) : input.trim() || image.length ? (
                <Icon cl="submit" name="发送" go={() => send()}>
                  <ArrowUp />
                </Icon>
              ) : (
                <Icon name="语音输入" go={voice}>
                  <AudioLines className="audio" />
                </Icon>
              )}
            </div>
          </div>
        </footer>
        {drawer && <div className="shade" onClick={() => slide(false)} />}
      </main>
      {crop !== null && (
        <Cropper
          src={image[crop]}
          close={() => setCrop(null)}
          save={(src) => {
            picture((a) => a.map((s, i) => (i === crop ? src : s)))
            setCrop(null)
          }}
        />
      )}
      {sharing && <Share messages={messages} start={sharing} exit={() => share(null)} />}
      {panel && (
        <div className={'backdrop ' + (settingsOpen ? 'pageStack' : '')} onClick={back}>
          {settingsOpen && (
            <section
              className="sheet settings settingRoot"
              ref={panel === '设置' ? sheet : null}
              aria-hidden={panel !== '设置'}
              role="dialog"
              aria-label={tr('设置')}
              inert={panel !== '设置' ? '' : undefined}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheetHead">
                <Icon name="返回" go={back}>
                  <ChevronLeft />
                </Icon>
                <strong>{tr('设置')}</strong>
                <span />
              </div>
              <>
                <small>{tr('账户')}</small>
                <div className="group">
                  <Row
                    icon={KeyRound}
                    title="DeepSeek API Key"
                    detail={hasKey ? tr('已保存') : tr('未设置')}
                    go={askKey}
                  />
                  <Row icon={Wallet} title="余额与充值" go={() => show('余额与充值')} />
                  <Row icon={FileInput} title="导入对话" go={() => show('导入对话')} />
                  <Row
                    icon={Download}
                    title="导出对话"
                    detail={rows.length + tr(' 个')}
                    go={() => (rows.length ? show('导出对话') : toast(tr('暂无可导出的对话')))}
                  />
                </div>
                <small>{tr('应用')}</small>
                <div className="group">
                  <Toggle label="显示 Token 用量" value={usage} change={setUsage} />
                  <Row
                    icon={Languages}
                    title="语言"
                    detail={localeOptions[locale]}
                    go={() => show('语言')}
                  />
                  <Row icon={Moon} title="外观" detail={theme} go={() => show('外观')} />
                  <Row icon={Type} title="字体大小" detail={size} go={() => show('字体大小')} />
                  <Row icon={Sparkles} title="互动示例" go={() => show('互动示例')} />
                </div>
                <small>{tr('关于')}</small>
                <div className="group">
                  <Row
                    icon={Download}
                    title="应用更新"
                    detail={autoUpdate ? tr('自动') : tr('手动')}
                    go={() => show('应用更新')}
                  />
                  <Row
                    icon={Info}
                    title="SeekWave Chat · 开源许可"
                    detail={version}
                    go={async () => {
                      license(await (await fetch('licenses.txt')).text())
                      show('开源许可')
                    }}
                  />
                </div>
                <p>
                  {tr(
                    '使用 deepseek-flash。对话保存在此设备，发送时将上下文直连 DeepSeek。卸载前请导出备份。',
                  )}
                </p>
              </>
            </section>
          )}
          {panel !== '设置' && (
            <section
              ref={sheet}
              key={panel}
              className={'sheet ' + (settingsOpen ? 'settings' : '')}
              role="dialog"
              aria-label={tr(panel)}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheetHead">
                <Icon name="返回" go={back}>
                  {settingsOpen ? <ChevronLeft /> : <X />}
                </Icon>
                <strong>{tr(panel)}</strong>
                <span />
              </div>
              {panel === '本轮消耗额度' && <Bill m={bill} />}
              {panel === '更多' && (
                <>
                  <div className="tools">
                    {native && (
                      <button
                        onClick={() => {
                          close()
                          native.camera()
                        }}
                      >
                        <Camera />
                        {tr('拍照')}
                      </button>
                    )}
                    <button onClick={() => photos.current.click()}>
                      <Image />
                      {tr('相册')}
                    </button>
                    <button onClick={() => files.current.click()}>
                      <Paperclip />
                      {tr('文本文件')}
                    </button>
                    <button onClick={() => show('互动示例')}>
                      <Sparkles />
                      {tr('互动示例')}
                    </button>
                  </div>
                  <div className="group">
                    <Row
                      icon={Sparkles}
                      title="交互卡片频率"
                      detail={{ off: tr('关闭'), natural: tr('按需'), high: tr('高') }[frequency]}
                      go={() => show('交互卡片频率')}
                    />
                    <Row icon={FileInput} title="导入对话" go={() => imports.current.click()} />
                    <Row icon={Settings2} title="设置" go={settings} />
                  </div>
                </>
              )}
              {panel === '交互卡片频率' && (
                <>
                  <div className="group">
                    {[
                      ['off', tr('关闭')],
                      ['natural', tr('按需')],
                      ['high', tr('高')],
                    ].map(([id, label]) => (
                      <Row
                        key={id}
                        title={label}
                        detail={frequency === id ? <Check /> : null}
                        go={() => {
                          setFrequency(id)
                          show('更多')
                        }}
                      />
                    ))}
                  </div>
                  <p>
                    {tr(
                      '默认按需。复习、试算和空间理解时优先提供一个小实验，日常问答和连续追问以文字为主。想继续练习可以直接说“再来一道”。',
                    )}
                  </p>
                </>
              )}
              {panel === '余额与充值' && <Balance connected={hasKey} />}
              {panel === '应用更新' && (
                <>
                  <div className="group">
                    <Toggle label="自动更新" value={autoUpdate} change={setAutoUpdate} />
                    <Row title="检查更新" detail={'v' + version} go={() => updates.check()} />
                    {updates.update && (
                      <Row
                        title="下载并安装"
                        detail={updates.update.version}
                        go={() => updates.install(updates.update)}
                      />
                    )}
                    <Row
                      title="打开发布页"
                      go={() => window.openLink('https://github.com/HWX-Xuan/SeekWave-Chat/releases')}
                    />
                  </div>
                  <p>{updates.status}</p>
                  <p>
                    {tr(
                      '开启后，应用在前台时每 6 小时最多检查一次 GitHub 发布版本，包含公开测试版。有新版本时自动下载和校验，由 Android 请求安装确认。',
                    )}
                  </p>
                </>
              )}
              {panel === '互动示例' && (
                <>
                  <p>{tr('在本机体验卡片。继续发送消息时才会调用 DeepSeek。')}</p>
                  <div className="group">
                    {getDemos().map(([title], i) => (
                      <Row
                        key={title}
                        icon={
                          [
                            ChartSpline,
                            BookOpen,
                            Calculator,
                            Box,
                            ClipboardList,
                            Settings2,
                            GalleryVerticalEnd,
                            ChartSpline,
                            Compass,
                          ][i]
                        }
                        title={title}
                        go={() => demo(i)}
                      />
                    ))}
                  </div>
                </>
              )}
              {panel === '开源许可' && <pre className="plain">{licenses}</pre>}
              {panel === '导入对话' && (
                <>
                  <p>
                    {tr(
                      '选择 DeepSeek、ChatGPT 的导出 ZIP、conversations.json 或SeekWave Chat备份。只导入当前分支，可先预览，重复内容自动跳过。',
                    )}
                  </p>
                  <button className="primary" onClick={() => imports.current.click()}>
                    {tr('选择 ZIP / JSON')}
                  </button>
                </>
              )}
              {panel === '导入预览' && backups && (
                <>
                  <p>
                    {tr('可导入')} {backups.chats.length} {tr('个 · 重复')} {backups.duplicates}{' '}
                    {tr('个 · 无法读取')} {backups.skipped} {tr('个')}
                  </p>
                  <div className="preview">
                    {backups.chats.map((c) => (
                      <p key={c.id}>
                        {c.title} · {c.messages.length} {tr('条')}
                      </p>
                    ))}
                  </div>
                  <button disabled={!backups.chats.length} className="primary" onClick={restore}>
                    {tr('确认导入')}
                  </button>
                </>
              )}
              {panel === '正在读取备份' && <p>{tr('正在本地解析…')}</p>}
              {panel === '导出对话' && (
                <>
                  <p>
                    {tr('将保存')} {rows.length}{' '}
                    {tr('个会话的明文 JSON，含图片和思考过程。请妥善保管，备份不包含 API Key。')}
                  </p>
                  <button
                    className="primary"
                    onClick={() => {
                      download(rows)
                      back()
                    }}
                  >
                    {tr('保存备份')}
                  </button>
                </>
              )}
              {panel === '连接 DeepSeek' && (
                <>
                  <p>
                    {native
                      ? tr('密钥加密保存在本机，直接向 DeepSeek 发送请求。')
                      : tr('浏览器预览仅在当前页面内存中保留密钥。')}
                    {tr('按官方 API 用量计费。')}
                  </p>
                  <label className="key">
                    <input
                      aria-label="API Key"
                      value={key}
                      onChange={(e) => keyIn(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      type={visible ? 'text' : 'password'}
                      placeholder={hasKey ? tr('输入新的 API Key') : 'sk-…'}
                    />
                    <Icon name="显示或隐藏密钥" go={() => reveal(!visible)}>
                      {visible ? <EyeOff /> : <Eye />}
                    </Icon>
                  </label>
                  <button className="primary" disabled={!key.trim()} onClick={onKey}>
                    {pending.current ? tr('保存并发送') : tr('保存密钥')}
                  </button>
                  <div className="links">
                    <button
                      className="link"
                      onClick={() => window.openLink('https://platform.deepseek.com/api_keys')}
                    >
                      {tr('获取 API Key')} <ExternalLink size={14} />
                    </button>
                    {hasKey && (
                      <button
                        className="danger"
                        onClick={() => {
                          if (saveKey('')) {
                            connect(false)
                            back()
                            toast(tr('已移除密钥'))
                          }
                        }}
                      >
                        {tr('移除密钥')}
                      </button>
                    )}
                  </div>
                </>
              )}
              {panel === '语言' && (
                <div className="group">
                  {Object.entries(localeOptions).map(([key, label]) => (
                    <Row
                      key={key}
                      title={label}
                      detail={locale === key ? <Check /> : null}
                      go={() => changeLanguage(key)}
                    />
                  ))}
                </div>
              )}
              {panel === '外观' && (
                <div className="group">
                  {['深色', '浅色', system].map((x) => (
                    <Row key={x} title={x} detail={theme === x ? <Check /> : ''} go={() => skin(x)} />
                  ))}
                </div>
              )}
              {panel === '字体大小' && (
                <>
                  <p style={{ fontSize: size }}>
                    {tr('你好，我是SeekWave Chat。当前字号')} {size}
                  </p>
                  <input
                    className="fontRange"
                    type="range"
                    min={14}
                    max={21}
                    value={size}
                    onChange={(e) => resize(+e.target.value)}
                  />
                </>
              )}
              {panel === '管理对话' && (
                <>
                  <p>{selected.title}</p>
                  <div className="group">
                    <Row
                      icon={selected.pinned ? PinOff : Pin}
                      title={selected.pinned ? tr('取消置顶') : '置顶'}
                      go={() => modify({ pinned: !selected.pinned })}
                    />
                    <Row icon={PenLine} title="重命名" go={() => show('重命名')} />
                    <Row icon={Trash2} title="删除对话" danger go={() => show('删除对话')} />
                  </div>
                </>
              )}
              {panel === '重命名' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const title = e.target.elements.title.value.trim()
                    if (title) modify({ title })
                  }}
                >
                  <input className="key" name="title" maxLength={100} defaultValue={selected.title} />
                  <button className="primary">{tr('保存')}</button>
                </form>
              )}
              {panel === '删除对话' && (
                <>
                  <p>
                    {tr('确定删除「')}
                    {selected.title}
                    {tr('」？此操作无法撤销。')}
                  </p>
                  <button className="primary red" onClick={remove}>
                    {tr('确认删除')}
                  </button>
                </>
              )}
            </section>
          )}
        </div>
      )}
      <input
        ref={photos}
        multiple
        hidden
        type="file"
        accept="image/*"
        onChange={(e) => attach(e, 'image')}
      />
      <input ref={files} hidden type="file" onChange={(e) => attach(e, 'file')} />
      <input
        ref={imports}
        hidden
        type="file"
        accept=".json,.zip,application/json,application/zip"
        onChange={(e) => attach(e, 'import')}
      />
      {zoom && (
        <div
          className="viewer"
          onClick={() => {
            zoomImage('')
            magnify(false)
          }}
        >
          <Icon name="关闭图片">
            <X />
          </Icon>
          <div>
            <img
              alt={tr('大图')}
              src={zoom}
              className={scale ? 'large' : ''}
              onClick={(e) => {
                e.stopPropagation()
                magnify(!scale)
              }}
            />
          </div>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          {tr(notice)}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
