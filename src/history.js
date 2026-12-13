import { unzipSync, strFromU8 } from 'fflate'
export const uid = () => crypto.randomUUID()
export const fresh = () => ({ id: uid(), title: '新对话', time: Date.now(), messages: [] })
export const signature = (c) =>
  JSON.stringify(
    c.messages.map((m) => [m.role, m.content, m.images || m.image || '', m.versions?.paths.length]),
  )
const text = (v) => (typeof v === 'string' ? v : '')
const picture = (s) =>
  /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s || '') ? s : undefined
function pathThrough(nodes, end, parent) {
  const visited = new Set(),
    result = []
  while (end != null) {
    const key = String(end)
    if (visited.has(key) || !nodes.has(key)) throw Error('会话分支不完整')
    visited.add(key)
    const node = nodes.get(key)
    result.push(node)
    end = node[parent]
  }
  return result.reverse()
}
function branch(c) {
  if (c.mapping) {
    const map = new Map(Object.entries(c.mapping))
    const leaf =
      c.current_node ??
      c.current_message_id ??
      [...map.keys()].reverse().find((k) => !map.get(k)?.children?.length)
    return pathThrough(map, leaf, 'parent')
      .map((n) => n.message)
      .filter(Boolean)
  }
  const rows = c.messages
  if (!Array.isArray(rows)) return []
  if (rows.length && rows.every((m) => 'parent_id' in m && m.id != null)) {
    const map = new Map(rows.map((m) => [String(m.id), m]))
    if (map.size !== rows.length) throw Error('重复的消息编号')
    const end = map.has(String(c.current_message_id))
      ? c.current_message_id
      : rows.reduce((a, b) => (+a.id > +b.id ? a : b)).id
    return pathThrough(map, end, 'parent_id')
  }
  return rows
}
function convert(m, files, depth = 0) {
  if (!m || depth > 80) return
  const images = Array.isArray(m.images) ? m.images.map(picture).filter(Boolean) : []
  let versions
  const v = m.versions
  if (Array.isArray(v?.paths) && Number.isInteger(v.index) && v.paths[v.index] === null) {
    const paths = v.paths.map((p) =>
      Array.isArray(p) ? p.map((x) => convert(x, files, depth + 1)).filter(Boolean) : null,
    )
    if (paths.every((p, k) => k === v.index || p?.length)) versions = { index: v.index, paths }
  }
  const role = String(
    m.role ?? m.author?.role ?? (m.isUser === true ? 'user' : m.isUser === false ? 'assistant' : ''),
  ).toLowerCase()
  if (!['assistant', 'user'].includes(role)) return
  let content = text(m.content) || text(m.text) || text(m.message) || text(m.content?.text)
  let reason = text(m.reason) || text(m.reasoning_content) || text(m.thinking),
    image = picture(m.image)
  const parts =
    m.fragments ??
    m.content?.fragments ??
    m.content?.parts ??
    (Array.isArray(m.content) ? m.content : [])
  for (const p of parts) {
    if (typeof p === 'string') {
      content += p
      continue
    }
    const type = p?.type?.toUpperCase()
    if (type === 'THINK') reason += text(p.content)
    if (['REQUEST', 'RESPONSE', 'TEMPLATE_RESPONSE', 'TEXT', 'INPUT_TEXT', 'OUTPUT_TEXT'].includes(type))
      content += text(p.content) || text(p.text)
    if (type === 'IMAGE_URL') image = picture(p.image_url?.url)
    if (type === 'FILE')
      for (const f of p.files || []) {
        const key = f.export_path,
          raw = files[key],
          ext = key?.split('.').pop()?.toLowerCase()
        if (!image && raw instanceof Uint8Array && /^(png|jpe?g|webp|gif)$/.test(ext)) {
          let s = ''
          for (let i = 0; i < raw.length; i += 8192)
            s += String.fromCharCode(...raw.subarray(i, i + 8192))
          image = 'data:image/' + (ext === 'jpg' ? 'jpeg' : ext) + ';base64,' + btoa(s)
        } else content += '\n[附件：' + text(f.file_name) + ']'
      }
  }
  if (content || image || images.length || reason)
    return {
      id: uid(),
      role,
      content,
      reason,
      image,
      images: images.length ? images : undefined,
      versions,
      elapsed: Number(m.elapsed) || undefined,
      sentAt: Number(m.sentAt) || undefined,
      searchCount: Number(m.searchCount) || undefined,
      compact: m.compact === true,
      usage: m.usage,
      sources: Array.isArray(m.sources)
        ? m.sources
            .filter(
              (r) =>
                typeof r?.title === 'string' &&
                typeof r.url === 'string' &&
                r.url.startsWith('https://'),
            )
            .slice(0, 60)
        : undefined,
    }
}
export function parseBackup(bytes) {
  const MB = 1024 * 1024
  if (bytes.length > 64 * MB) throw Error('请选择 64 MB 以内的备份')
  const zip = bytes[0] === 80 && bytes[1] === 75
  let total = 0,
    skipped = 0
  const files = zip
    ? unzipSync(bytes, {
        filter: (f) => {
          if (
            !/(^|\/)(chat_sessions\/[^/]+\.json|conversations(?:-\d+)?\.json|chat_sessions\/[^/]+_files\/.*\.(png|webp|gif|jpe?g))$/i.test(
              f.name,
            )
          )
            return false
          if ((total += f.originalSize) > 96 * MB || f.originalSize > 64 * MB)
            throw Error('解压内容过大，请分批导入 JSON')
          return true
        },
      })
    : { 'backup.json': bytes }
  const chats = []
  for (const [key, bin] of Object.entries(files)) {
    if (!/\.json$/i.test(key)) continue
    let data
    try {
      data = JSON.parse(strFromU8(bin).replace(/^\uFEFF/, ''))
    } catch {
      skipped++
      continue
    }
    let rows = data?.conversations ?? data?.chats ?? data?.sessions ?? data
    if (Array.isArray(rows) && rows[0]?.role) rows = [{ messages: rows }]
    for (const c of Array.isArray(rows) ? rows : [rows]) {
      try {
        const messages = branch(c)
          .map((m) => convert(m, files))
          .filter(Boolean)
        if (!messages.length) {
          skipped++
          continue
        }
        let t = c.time ?? c.updated_at ?? c.update_time ?? c.inserted_at ?? c.create_time
        t = typeof t === 'number' ? (t < 1e11 ? t * 1000 : t) : Date.parse(t)
        chats.push({
          ...fresh(),
          title: (text(c.title) || text(c.name) || messages[0].content || '导入对话').slice(0, 100),
          time: Number.isFinite(t) ? t : Date.now(),
          pinned: !!(c.pinned ?? c.is_pinned),
          messages,
        })
      } catch {
        skipped++
      }
    }
  }
  if (!chats.length) throw Error('没有找到可读会话，请选择聊天导出 ZIP 或 JSON')
  return { chats, skipped }
}
export function uniqueChats(existing, incoming) {
  const seen = new Set(existing.map(signature))
  return incoming.filter((c) => {
    const hash = signature(c)
    if (seen.has(hash)) return false
    seen.add(hash)
    return true
  })
}
let db
export function openHistory() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open('liuguang', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('chats', { keyPath: 'id' })
    r.onerror = () => fail(r.error)
    r.onsuccess = () => {
      db = r.result
      const all = db.transaction('chats').objectStore('chats').getAll()
      all.onsuccess = () => ok(all.result)
      all.onerror = () => fail(all.error)
    }
  })
}
export function save(rows, remove) {
  return new Promise((ok, fail) => {
    const tx = db.transaction('chats', 'readwrite'),
      store = tx.objectStore('chats')
    for (const c of rows) store.put(c)
    if (remove) store.delete(remove)
    tx.oncomplete = () => ok()
    tx.onabort = () => fail(tx.error)
  })
}
