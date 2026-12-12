import { useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Volume2,
  VolumeX,
  AudioLines,
  CirclePlus,
  Atom,
  PanelsTopLeft,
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
  ChevronDown,
  Info,
  StopCircle,
} from 'lucide-react'
import { Answer, Photo } from './Cards'
import { writeClipboard } from './primitives'
import { fresh, openHistory, parseBackup, uniqueChats, save, uid } from './history'
import { configured, saveKey, native, chat, compress, download, speak } from './transport'
import { request } from './model'
import { demos } from './demos'
import './style.css'

const Logo = () => (
  <svg className="logo" viewBox="18 22 72 66" aria-label="SeekWave Chat">
    <path fill="#6487ff" d="M22 63C38 15 57 83 85 32C70 94 48 29 22 63Z" />
    <path fill="#96bdff" d="M28 77C45 42 61 93 83 53C69 100 47 53 28 77Z" />
  </svg>
)
function Icon({ name, go, children, cl = '' }) {
  return (
    <button className={'icon ' + cl} aria-label={name} onClick={go}>
      {children}
    </button>
  )
}
function Row({ icon: Pic, title, detail, go, danger }) {
  return (
    <button className={'row ' + (danger ? 'danger' : '')} onClick={go}>
      {Pic && <Pic />}
      <span>{title}</span>
      {detail}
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
const clean = (s) =>
  s
    .replace(/```(?:json )?dsh-ui[\s\S]*?```/g, '')
    .replace(/[#*`]/g, '')
    .trim()
function App() {
  const [rows, list] = useState([]),
    [current, choose] = useState(fresh),
    [loaded, ready] = useState(false)
  const [input, type] = useState(''),
    [image, picture] = useState(''),
    [thinking, think] = usePref('thinking', false),
    [gen, generate] = usePref('gen', true)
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
  window.notice = toast
  window.dictate = (text) => {
    show('')
    type((prev) => prev + text)
  }
  window.zoomImage = zoomImage
  window.cameraPhoto = picture
  useEffect(() => {
    openHistory()
      .then((chats) => {
        list(chats)
        choose(chats.find((c) => c.id === localStorage.last) || fresh())
        ready(true)
      })
      .catch(() => toast('本地数据库不可用，请检查存储权限和空间'))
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
    stick.current = true
    log.current.scrollTop = log.current.scrollHeight
    scrollMore(false)
  }
  useLayoutEffect(() => {
    if (current.demo) {
      stick.current = false
      log.current.scrollTop = 0
      scrollMore(log.current.scrollHeight - log.current.clientHeight > 82)
    } else if (stick.current) bottom()
  }, [current, busy])
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (stick.current) bottom()
    })
    observer.observe(log.current)
    observer.observe(log.current.firstElementChild)
    return () => observer.disconnect()
  }, [])
  function close() {
    show('')
    keyIn('')
    reveal(false)
    pending.current = false
    preview(null)
  }
  window.goBack = () => {
    if (window.closePlot) window.closePlot()
    else if (zoom) {
      zoomImage('')
      magnify(false)
    } else if (panel) close()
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
    save([c]).catch(() => toast('保存失败，请检查手机剩余空间'))
  }
  function navigate(c) {
    stop.current?.()
    speak('')
    choose(c)
    type('')
    picture('')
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
    if (!text && !img) return
    if (!hasKey && !confirmed) {
      type(text)
      picture(img)
      pending.current = true
      show('连接 DeepSeek')
      return
    }
    const before = retry ? messages.slice(0, -2) : messages
    const user = { id: uid(), role: 'user', content: text, image: img || undefined }
    const prior = [...before, user]
    const answer = { id: uid(), role: 'assistant', content: '', reason: '' }
    const base = {
      ...current,
      demo: false,
      title: before.length ? current.title : text.slice(0, 25) || '图片问答',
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
    picture('')
    wait(true)
    stick.current = true
    box.current.blur()
    localStorage.last = base.id
    store({ ...base, messages: prior })
    flush()
    stop.current = chat(
      request(prior, thinking, gen),
      (part) => {
        answer.content += part.content
        answer.reason += part.reason
        if (!frame) frame = setTimeout(flush, 48)
      },
      (error) => {
        clearTimeout(frame)
        stop.current = null
        answer.error = error || (!answer.content ? '没有收到正文，请重试' : '')
        const c = snapshot()
        choose(c)
        store(c)
        wait(false)
        if (auto && !error) speak(clean(answer.content))
      },
    )
  }
  const replyRef = useRef()
  replyRef.current = (msg, draft) => {
    if (draft || busy || input || image) {
      type((old) => [old, msg].filter(Boolean).join('\n'))
      toast('已填入输入框，确认后发送')
      return
    }
    send(msg, '')
  }
  const reply = useCallback((...args) => replyRef.current(...args), [])
  function demo(i) {
    const [title, q, a] = demos[i]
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
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      if (what === 'import') {
        if (f.size > 64 * 1024 * 1024) throw Error('备份文件超过 64 MB，请分批导入')
        show('正在读取备份')
        const { chats, skipped } = parseBackup(new Uint8Array(await f.arrayBuffer()))
        const unique = uniqueChats(rows, chats)
        preview({ chats: unique, duplicates: chats.length - unique.length, skipped })
        show('导入预览')
      } else if (what === 'image') {
        if (f.size > 25000000) throw Error('请选择 25 MB 以内的图片')
        picture(await compress(f))
        close()
      } else {
        if (f.size > 250000 || !/\.(txt|md|json|csv|log|py|js|ts|java|cpp|xml|html|css)$/i.test(f.name))
          throw Error('支持 250 KB 以内的文本、代码或 CSV 文件')
        const body = await f.text()
        type((old) => old + '\n附件 ' + f.name + '\n' + body + '\n')
        close()
      }
    } catch (err) {
      close()
      toast(err.message || '文件无法读取')
    }
  }
  async function restore() {
    try {
      await save(backups.chats)
      list((old) => [...backups.chats, ...old])
      toast('已导入 ' + backups.chats.length + ' 个对话')
      close()
      search('')
      slide(true)
    } catch {
      toast('保存失败，没有导入任何会话')
    }
  }
  function onKey() {
    const s = key.trim()
    if (!/^[!-~]{8,256}$/.test(s) || !saveKey(s)) return toast('无法保存，请检查 API Key')
    const go = pending.current
    connect(true)
    close()
    slide(false)
    if (go) send(input, image, false, true)
    else toast('已保存，下次对话时连接')
  }
  const visibleRows = rows
    .filter(
      (c) =>
        !term ||
        c.title.toLowerCase().includes(term.toLowerCase()) ||
        c.messages.some((m) => m.content.toLowerCase().includes(term.toLowerCase())),
    )
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.time - a.time)
  const settings = () => show('设置')
  const askKey = () => show('连接 DeepSeek')
  const voice = () => {
    if (native) return native.listen()
    try {
      const s = new webkitSpeechRecognition()
      s.lang = 'zh-CN'
      s.onresult = (e) => window.dictate(e.results[0][0].transcript)
      s.onerror = () => toast('语音服务不可用')
      s.start()
    } catch {
      toast('当前浏览器不支持语音输入')
    }
  }
  const system = '跟随系统'
  return (
    <div
      className={'shell ' + (drawer ? 'open' : '')}
      onTouchStart={(e) => {
        start.current = e.touches[0]
      }}
      onTouchEnd={(e) => {
        if (panel || !start.current || e.target.closest('input,textarea,.gen,pre,.table')) return
        const t = e.changedTouches[0],
          dx = t.clientX - start.current.clientX
        if (Math.abs(t.clientY - start.current.clientY) < 55) {
          if (dx > 65 && start.current.clientX < 60) slide(true)
          if (dx < -65 && drawer) slide(false)
        }
      }}
    >
      <aside inert={drawer ? undefined : ''}>
        <label className="search">
          <Search />
          <input placeholder="搜索对话内容…" value={term} onChange={(e) => search(e.target.value)} />
          {term && (
            <Icon name="清空搜索" go={() => search('')}>
              <X />
            </Icon>
          )}
        </label>
        <div className="history">
          {visibleRows.length === 0 && (
            <div className="noHistory">{term ? '没有匹配的对话' : '暂无历史对话'}</div>
          )}
          {visibleRows.map((c, i) => (
            <div key={c.id}>
              {(!i || group(c) !== group(visibleRows[i - 1])) && <small>{group(c)}</small>}
              <div className={'historyLine ' + (current.id === c.id ? 'selected' : '')}>
                <button onClick={() => navigate(c)}>{c.title}</button>
                <Icon
                  name="管理对话"
                  go={() => {
                    if (busy) return toast('请先停止生成')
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
          <div>{current.demo ? '离线示例' : messages.length ? current.title : ''}</div>
          <Icon
            name={auto ? '关闭自动朗读' : '开启自动朗读'}
            go={() => {
              read(!auto)
              speak('')
              toast(auto ? '已关闭朗读' : '将自动朗读新回复')
            }}
          >
            {auto ? <Volume2 /> : <VolumeX />}
          </Icon>
          <Icon name="新对话" go={() => navigate(fresh())}>
            <CirclePlus />
          </Icon>
        </header>
        <div
          className="scroll"
          ref={log}
          onScroll={(e) => {
            const el = e.currentTarget
            stick.current = el.scrollHeight - el.clientHeight - el.scrollTop < 82
            scrollMore(!stick.current)
          }}
        >
          <div className="transcript">
            {!messages.length && (
              <div className="welcome">
                <Logo />
                <h1>{rows.length ? '欢迎回来，想从哪里开始？' : '你好，我能帮什么忙吗？'}</h1>
                {!hasKey && (
                  <div className="welcomeBtns">
                    <button onClick={askKey}>连接 DeepSeek</button>
                    <span>·</span>
                    <button onClick={() => show('互动示例')}>体验交互卡片</button>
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
                查看更早消息
              </button>
            )}
            {messages.slice(-limit).map((m, i) => {
              const last = m === messages.at(-1),
                writing = busy && last
              if (m.role === 'user')
                return (
                  <div className="mine" key={m.id}>
                    {m.image && <Photo src={m.image} />}
                    <div
                      onDoubleClick={() => {
                        if (!busy) {
                          type(m.content)
                          picture(m.image || '')
                          box.current.focus()
                        }
                      }}
                    >
                      {m.content}
                    </div>
                  </div>
                )
              const prev = messages.at(-2)
              return (
                <article key={m.id}>
                  {m.reason && (
                    <details className="reason" open={writing && !m.content}>
                      <summary>
                        <Atom />
                        {writing && !m.content ? '正在思考' : '思考过程'}
                        <ChevronDown />
                      </summary>
                      {m.reason}
                    </details>
                  )}
                  {!m.content && !m.reason && writing && <span className="pulse" />}
                  <Answer content={m.content} id={m.id} busy={writing} reply={reply} />
                  {m.error && (
                    <div className="error">
                      {m.error}
                      {m.error.includes('Key') && (
                        <button className="link" onClick={askKey}>
                          {' '}
                          更换
                        </button>
                      )}
                    </div>
                  )}
                  {!writing && (
                    <div className="actions">
                      {m.content && (
                        <>
                          <Icon name="复制回答" go={() => writeClipboard(m.content)}>
                            <Copy />
                          </Icon>
                          <Icon
                            name="朗读回答"
                            go={() => {
                              speak(clean(m.content))
                              toast('点右侧按钮可停止朗读')
                            }}
                          >
                            <Volume2 />
                          </Icon>
                          <Icon name="停止朗读" go={() => speak('')}>
                            <StopCircle />
                          </Icon>
                        </>
                      )}
                      {last && prev?.role === 'user' && !current.demo && (
                        <Icon name="重新生成" go={() => send(prev.content, prev.image || '', true)}>
                          <RefreshCw />
                        </Icon>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
        <footer>
          {more && (
            <Icon cl="down" name="回到底部" go={bottom}>
              <ArrowDown />
            </Icon>
          )}
          <div className="composer">
            {image && (
              <div className="pending">
                <Photo src={image} />
                <Icon name="移除图片" go={() => picture('')}>
                  <X />
                </Icon>
              </div>
            )}
            <textarea
              aria-label="消息"
              ref={box}
              placeholder="发消息或使用语音"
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
              <button
                className={'chip ' + (thinking ? 'on' : '')}
                onClick={() => think(!thinking)}
                aria-pressed={thinking}
              >
                <Atom />
                深度思考
              </button>
              <button
                className={'chip ' + (gen ? 'on' : '')}
                onClick={() => generate(!gen)}
                aria-pressed={gen}
              >
                <PanelsTopLeft />
                智能卡片
              </button>
              <span />
              <Icon name="更多" go={() => show('更多')}>
                <CirclePlus />
              </Icon>
              {busy ? (
                <Icon cl="submit" name="停止生成" go={() => stop.current?.()}>
                  <Square fill="currentColor" />
                </Icon>
              ) : input.trim() || image ? (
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
      {panel && (
        <div className="backdrop" onClick={close}>
          <section
            className={'sheet ' + (panel === '设置' ? 'settings' : '')}
            role="dialog"
            aria-label={panel}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheetHead">
              <Icon name="返回" go={close}>
                {panel === '设置' ? <ChevronLeft /> : <X />}
              </Icon>
              <strong>{panel}</strong>
              <span />
            </div>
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
                      拍照
                    </button>
                  )}
                  <button onClick={() => photos.current.click()}>
                    <Image />
                    相册
                  </button>
                  <button onClick={() => files.current.click()}>
                    <Paperclip />
                    文本文件
                  </button>
                  <button onClick={() => show('互动示例')}>
                    <Sparkles />
                    互动示例
                  </button>
                </div>
                <div className="group">
                  <Row icon={FileInput} title="导入对话" go={() => imports.current.click()} />
                  <Row icon={Settings2} title="设置" go={settings} />
                </div>
              </>
            )}
            {panel === '互动示例' && (
              <>
                <p>在本机体验卡片。继续发送消息时才会调用 DeepSeek。</p>
                <div className="group">
                  {demos.map(([title], i) => (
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
            {panel === '设置' && (
              <>
                <small>账户</small>
                <div className="group">
                  <Row
                    icon={KeyRound}
                    title="DeepSeek API Key"
                    detail={hasKey ? '已保存' : '未设置'}
                    go={askKey}
                  />
                  <Row icon={FileInput} title="导入对话" go={() => show('导入对话')} />
                  <Row
                    icon={Download}
                    title="导出对话"
                    detail={rows.length + ' 个'}
                    go={() => (rows.length ? show('导出对话') : toast('暂无可导出的对话'))}
                  />
                </div>
                <small>应用</small>
                <div className="group">
                  <Row icon={Moon} title="外观" detail={theme} go={() => show('外观')} />
                  <Row icon={Type} title="字体大小" detail={size} go={() => show('字体大小')} />
                  <Row icon={Sparkles} title="互动示例" go={() => show('互动示例')} />
                </div>
                <small>关于</small>
                <div className="group">
                  <Row
                    icon={Info}
                    title="SeekWave Chat · 开源许可"
                    detail="0.1.0"
                    go={async () => {
                      license(await (await fetch('licenses.txt')).text())
                      show('开源许可')
                    }}
                  />
                </div>
                <p>
                  使用 deepseek-flash。对话保存在此设备，发送时将上下文直连 DeepSeek。卸载前请导出备份。
                </p>
              </>
            )}
            {panel === '开源许可' && <pre className="plain">{licenses}</pre>}
            {panel === '导入对话' && (
              <>
                <p>
                  选择 DeepSeek、ChatGPT 的导出 ZIP、conversations.json 或SeekWave
                  Chat备份。只导入当前分支，可先预览，重复内容自动跳过。
                </p>
                <button className="primary" onClick={() => imports.current.click()}>
                  选择 ZIP / JSON
                </button>
              </>
            )}
            {panel === '导入预览' && backups && (
              <>
                <p>
                  可导入 {backups.chats.length} 个 · 重复 {backups.duplicates} 个 · 无法读取{' '}
                  {backups.skipped} 个
                </p>
                <div className="preview">
                  {backups.chats.map((c) => (
                    <p key={c.id}>
                      {c.title} · {c.messages.length} 条
                    </p>
                  ))}
                </div>
                <button disabled={!backups.chats.length} className="primary" onClick={restore}>
                  确认导入
                </button>
              </>
            )}
            {panel === '正在读取备份' && <p>正在本地解析…</p>}
            {panel === '导出对话' && (
              <>
                <p>
                  将保存 {rows.length} 个会话的明文 JSON，含图片和思考过程。请妥善保管，备份不包含 API
                  Key。
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    download(rows)
                    close()
                  }}
                >
                  保存备份
                </button>
              </>
            )}
            {panel === '连接 DeepSeek' && (
              <>
                <p>
                  {native
                    ? '密钥加密保存在本机，直接向 DeepSeek 发送请求。'
                    : '浏览器预览仅在当前页面内存中保留密钥。'}
                  按官方 API 用量计费。
                </p>
                <label className="key">
                  <input
                    aria-label="API Key"
                    value={key}
                    onChange={(e) => keyIn(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    type={visible ? 'text' : 'password'}
                    placeholder={hasKey ? '输入新的 API Key' : 'sk-…'}
                  />
                  <Icon name="显示或隐藏密钥" go={() => reveal(!visible)}>
                    {visible ? <EyeOff /> : <Eye />}
                  </Icon>
                </label>
                <button className="primary" disabled={!key.trim()} onClick={onKey}>
                  {pending.current ? '保存并发送' : '保存密钥'}
                </button>
                <div className="links">
                  <button
                    className="link"
                    onClick={() => window.openLink('https://platform.deepseek.com/api_keys')}
                  >
                    获取 API Key <ExternalLink size={14} />
                  </button>
                  {hasKey && (
                    <button
                      className="danger"
                      onClick={() => {
                        if (saveKey('')) {
                          connect(false)
                          close()
                          toast('已移除密钥')
                        }
                      }}
                    >
                      移除密钥
                    </button>
                  )}
                </div>
              </>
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
                <p style={{ fontSize: size }}>你好，我是SeekWave Chat。当前字号 {size}</p>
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
                    title={selected.pinned ? '取消置顶' : '置顶'}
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
                <button className="primary">保存</button>
              </form>
            )}
            {panel === '删除对话' && (
              <>
                <p>确定删除「{selected.title}」？此操作无法撤销。</p>
                <button className="primary red" onClick={remove}>
                  确认删除
                </button>
              </>
            )}
          </section>
        </div>
      )}
      <input ref={photos} hidden type="file" accept="image/*" onChange={(e) => attach(e, 'image')} />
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
              alt="大图"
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
          {notice}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
