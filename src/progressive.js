// Only publish fully parsed members. Brackets in SVG paths and escaped quotes are data.
export function previewJSON(raw) {
  if (raw.length > 90000) return ''
  let quote = false,
    slash = false,
    end = 0,
    tail = ''
  const stack = []
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]
    if (quote) {
      if (slash) slash = false
      else if (c === '\\') slash = true
      else if (c === '"') quote = false
      continue
    }
    if (c === '"') quote = true
    if (c === '[' || c === '{') stack.push(c === '[' ? ']' : '}')
    if (stack.length > 20) return ''
    if (c === ']' || c === '}') {
      if (stack.pop() !== c) break
      if (!stack.length || stack.at(-1) === ']') {
        end = i + 1
        tail = stack.slice().reverse().join('')
      }
    }
  }
  if (!end) return ''
  const candidate = raw.slice(0, end) + tail
  try {
    const x = JSON.parse(candidate)
    if (x?.items?.length || x?.type) return candidate
  } catch {}
  return ''
}
export function formulas(s) {
  return s.replace(
    /```[\s\S]*?(?:```|$)|`[^`\n]*`|\\\[([\s\S]*?)\\\]|\\\((.+?)\\\)|\$\$([^\n$]+)\$\$/g,
    (raw, block, inline, dollars) => {
      if (inline !== undefined) return '$' + inline.trim() + '$'
      if (block !== undefined || dollars !== undefined)
        return '\n\n$$\n' + (block ?? dollars).trim() + '\n$$\n\n'
      return raw
    },
  )
}
