import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Answer } from './Cards'
import { tr } from './locale'
import { plainReply } from './plain'

const width = 375
const frame = () => new Promise((r) => requestAnimationFrame(r))

// Copy only answer blocks. The surrounding chat contains private reasoning,
// source panels, usage data and action buttons that must stay out of exports.
function snapshot(source, target) {
  const blocks = source.querySelectorAll(':scope > .prose,:scope > .gen,:scope > .extraCard > .gen')
  for (const block of blocks) {
    const copy = block.cloneNode(true)
    const canvases = block.querySelectorAll('canvas')
    copy.querySelectorAll('canvas').forEach((canvas, i) => {
      const image = new Image()
      try {
        image.src = canvases[i].toDataURL()
        image.style.cssText = canvas.style.cssText
        image.style.maxWidth = '100%'
        canvas.replaceWith(image)
      } catch {
        canvas.replaceWith(canvases[i].getAttribute('aria-label') || tr('图形不可用'))
      }
    })
    copy.querySelectorAll('input').forEach((input) => {
      input.setAttribute('value', input.value)
      input.toggleAttribute('checked', input.checked)
    })
    copy.querySelectorAll('textarea').forEach((el) => {
      el.textContent = el.value
    })
    copy.querySelectorAll('option').forEach((el) => el.toggleAttribute('selected', el.selected))
    copy
      .querySelectorAll('.code button,script,iframe,object,embed,.fallback')
      .forEach((el) => el.remove())
    copy.querySelectorAll('img').forEach((img) => {
      img.removeAttribute('loading')
      if (!img.src.startsWith('data:image/')) img.replaceWith(img.alt || tr('[图片]'))
    })
    target.append(copy)
  }
  return blocks.length > 0
}

function paperCss() {
  const styles = [...document.styleSheets]
    .filter((s) => s.href?.startsWith(location.origin + '/'))
    .flatMap((s) => [...s.cssRules].map((rule) => rule.cssText))
    .join('\n')
  return (
    styles +
    '\n:root{font-size:' +
    getComputedStyle(document.documentElement).fontSize +
    '}' +
    '\n*{animation:none!important;transition:none!important} .printChat{position:relative;left:0;top:0}'
  )
}

async function raster(paper, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 2
  canvas.height = height * 2
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const style = document.createElement('style')
  style.textContent = paperCss()
  const serialize = (node) => new XMLSerializer().serializeToString(node)
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" lang="' +
    document.documentElement.lang +
    '" width="' +
    width +
    '" height="' +
    height +
    '"><foreignObject width="100%" height="100%">' +
    '<div xmlns="http://www.w3.org/1999/xhtml">' +
    serialize(style) +
    serialize(paper) +
    '</div></foreignObject></svg>'
  const img = new Image()
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await img.decode()
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  // Some older WebViews silently skip foreignObject.
  if (!ctx.getImageData(25, 20, 400, 92).data.some((v, i) => i % 4 === 0 && v < 195))
    throw Error('Empty print surface')
  return canvas.toDataURL('image/png')
}

export async function renderPng(messages, readable) {
  const stage = document.createElement('div')
  stage.setAttribute('aria-hidden', 'true')
  stage.inert = true
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:375px;pointer-events:none'
  const paper = document.createElement('div')
  paper.className = 'printChat'
  stage.append(paper)
  document.body.append(stage)
  const roots = []
  const add = (tag, cls, text = '') => {
    const el = document.createElement(tag)
    el.className = cls
    el.textContent = text
    paper.append(el)
    return el
  }
  try {
    add('div', 'printBrand', 'SeekWave Chat')
    const live = new Map(
      [...document.querySelectorAll('main article[data-answer-id]')].map((el) => [
        el.dataset.answerId,
        el,
      ]),
    )
    for (const m of messages) {
      if (m.role === 'user') {
        add('div', 'printUser', readable(m))
        continue
      }
      const article = add('article', '')
      let source = live.get(String(m.id))
      if (!source) {
        source = document.createElement('article')
        stage.append(source)
        const root = createRoot(source)
        roots.push(root)
        flushSync(() =>
          root.render(<Answer content={m.content} id={'export-' + m.id} reply={() => {}} />),
        )
        await frame()
        await frame()
      }
      if (!snapshot(source, article)) article.textContent = plainReply(m.content, tr)
      if (paper.offsetHeight > 6150) throw new RangeError(tr('内容过长，请减少选择的对话组'))
    }
    add('div', 'printEnd', 'SeekWave Chat')
    add('div', 'printNote', tr('内容由 AI 生成，请仔细甄别'))
    await Promise.all(
      [...paper.querySelectorAll('img')].map((el) =>
        el.decode().catch(() => el.replaceWith(el.alt || tr('[图片]'))),
      ),
    )
    await document.fonts.ready
    // Fit wide formulae, tables and diagrams to paper without clipping.
    for (const el of paper.querySelectorAll('.table,.katex-display,.gen')) {
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) {
        const scale = el.clientWidth / el.scrollWidth
        el.style.zoom = scale
        el.style.width = el.scrollWidth + 'px'
      }
    }
    const height = Math.ceil(paper.getBoundingClientRect().height) + 4
    if (height > 6150) throw new RangeError(tr('内容过长，请减少选择的对话组'))
    return await raster(paper, height)
  } finally {
    roots.forEach((root) => root.unmount())
    stage.remove()
  }
}
