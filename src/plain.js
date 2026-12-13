import { unified } from 'unified'
import parse from 'remark-parse'
import gfm from 'remark-gfm'
import math from 'remark-math'
import { formulas } from './progressive.js'

const parser = unified().use(parse).use(gfm).use(math)
const join = (items, sep = '\n') => items.filter((s) => s !== '' && s != null).join(sep)

// Imported answers sometimes contain a second layer of Markdown escaping.
export function normalizeReply(text) {
  if (!/\\\*\\\*|\\#\\#|\\`\\`\\`dsh-ui/.test(text)) return text
  return text.replace(
    /^```[^\n]*\n[\s\S]*?^```[ \t]*$|`[^`\n]+`|\\([*#>`.\-])|\\\r?\n/gm,
    (raw, mark) => mark ?? (raw.startsWith('\\') ? '\n' : raw),
  )
}

function cardText(raw, t) {
  const field = (x) =>
    typeof x === 'string'
      ? x.replace(/\{\{[^}]*\}\}/g, '').trim()
      : typeof x === 'number'
        ? String(x)
        : ''
  const cell = (x) => field(x) || field(x?.label) || field(x?.title) || field(x?.alt)
  function describe(n, level = 0) {
    if (!n || level > 16) return ''
    const parts = [field(n.time), field(n.title), field(n.question), field(n.label), field(n.desc)]
    if (n.type === 'text') parts.push(field(n.content))
    if (n.type === 'choices' && !n.title) parts.push(field(n.prompt))
    if (n.type === 'image') parts.push(field(n.alt) || t('[图片]'))
    if (n.type === 'matrix2' && Array.isArray(n.values)) {
      const [a, b, c, d] = n.values
      parts.push('A = [[' + [a, b].join(', ') + '], [' + [c, d].join(', ') + ']]')
    }
    if (n.type === 'plot' && Array.isArray(n.series)) parts.push(...n.series.map((s) => field(s.expr)))
    if (n.type === 'gears')
      parts.push(t('齿轮实验') + ' · ' + [n.driver, n.driven].map(field).join(' → '))
    if (n.type === 'match' && Array.isArray(n.pairs))
      parts.push(...n.pairs.filter(Array.isArray).map((p) => p.map(cell).join(' — ')))
    if (n.type === 'progress') parts.push(field(n.valueLabel) || field(n.value) + '%')
    else if (n.type !== 'svg') parts.push(field(n.value))
    const lines = [join([...new Set(parts)], ' · ')]
    if (Array.isArray(n.columns)) lines.push(n.columns.map(cell).join('\t'))
    if (Array.isArray(n.rows))
      lines.push(...n.rows.filter(Array.isArray).map((row) => row.map(cell).join('\t')))
    for (const group of [n.tabs, n.items, n.options]) {
      if (Array.isArray(group))
        for (const x of group) lines.push(typeof x === 'string' ? x : describe(x, level + 1))
    }
    return join(lines)
  }
  try {
    return describe(JSON.parse(raw)) || t('交互卡片')
  } catch {
    return t('交互卡片')
  }
}

export function plainReply(text, t = (s) => s) {
  function render(n) {
    const children = () => n.children?.map(render) || []
    switch (n.type) {
      case 'root':
      case 'blockquote':
      case 'listItem':
        return join(children(), n.type === 'root' ? '\n\n' : '\n')
      case 'list':
        return children()
          .map((s, i) => {
            const check = n.children[i].checked
            const prefix =
              check != null ? (check ? '☑ ' : '☐ ') : n.ordered ? (n.start ?? 1) + i + '. ' : '• '
            return prefix + s.replace(/\n/g, '\n  ')
          })
          .join('\n')
      case 'table':
        return children().join('\n')
      case 'tableRow':
        return children().join('\t')
      case 'break':
        return '\n'
      case 'thematicBreak':
      case 'definition':
      case 'html':
        return ''
      case 'image':
        return n.alt || t('[图片]')
      case 'link': {
        const label = children().join('')
        return n.url && /^https?:/.test(n.url) && label !== n.url ? label + ' (' + n.url + ')' : label
      }
      case 'code':
        return /^(?:json\s+)?dsh-ui$/i.test(join([n.lang, n.meta], ' ')) ? cardText(n.value, t) : n.value
      case 'text':
        return n.value.replace(/\*\*([^\n*]+)\*\*/g, '$1')
      default:
        return n.value ?? children().join('')
    }
  }
  const source = normalizeReply(text)
  try {
    return render(parser.parse(formulas(source))).trim()
  } catch {
    return source.replace(/```(?:json\s+)?dsh-ui[\s\S]*?(?:```|$)/g, t('交互卡片'))
  }
}
