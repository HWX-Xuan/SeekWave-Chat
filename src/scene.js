import { tr } from './locale'
// Orthographic software projection for WebViews without a working WebGL context.
import { loadGenuiAsset } from '../node_modules/@changfenhuang/dsh-genui/src/client/asset-loader.ts'
const { sin, cos, PI } = Math
const vec = (v, f) => [0, 1, 2].map((i) => (Number.isFinite(v?.[i]) ? v[i] : Number.isFinite(v) ? v : f))
function rotate([x, y, z], [rx, ry, rz]) {
  ;[x, y] = [x * cos(rz) - y * sin(rz), x * sin(rz) + y * cos(rz)]
  ;[x, z] = [x * cos(ry) + z * sin(ry), z * cos(ry) - x * sin(ry)]
  return [x, y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)]
}
function mesh(m) {
  const shapes = []
  const s = vec(m.size, 1),
    pos = vec(m.position, 0),
    rot = vec(m.rotation, 0),
    scale = vec(m.scale, 1)
  const color = /^#[a-f0-9]{6}$/i.test(m.color) ? m.color : '#659ef2'
  function add(face) {
    shapes.push({
      color,
      points: face.map((p) =>
        rotate(
          p.map((v, i) => v * s[i] * scale[i]),
          rot,
        ).map((v, i) => v + pos[i]),
      ),
    })
  }
  if (m.shape === 'box') {
    const p = Array.from({ length: 8 }, (_, i) => [1, 2, 4].map((k) => (i & k ? 0.5 : -0.5)))
    for (const face of [
      [0, 1, 3, 2],
      [4, 6, 7, 5],
      [0, 4, 5, 1],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 5, 7, 3],
    ]) {
      // Tile flat faces so depth ordering also holds where adjacent solids meet.
      const [a, b, , d] = face.map((i) => p[i])
      const at = (u, v) => a.map((n, i) => n + u * (b[i] - n) + v * (d[i] - n))
      for (let x = 0; x < 6; x++)
        for (let y = 0; y < 6; y++)
          add(
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ].map(([i, j]) => at((x + i) / 6, (y + j) / 6)),
          )
    }
  } else {
    const tube = m.shape === 'torus',
      ball = m.shape === 'sphere'
    const point = (u, v) => {
      const t = tube ? v * 2 * PI : (v - 0.5) * PI
      const radius = tube
        ? 0.365 + 0.135 * cos(t)
        : ball
          ? 0.5 * cos(t)
          : m.shape === 'cone'
            ? 0.5 * (1 - v)
            : 0.5
      return [radius * cos(u), tube ? 0.135 * sin(t) : ball ? 0.5 * sin(t) : v - 0.5, radius * sin(u)]
    }
    const n = 28,
      k = tube || ball ? 14 : 1
    for (let i = 0; i < n; i++) {
      const u = (i * 2 * PI) / n,
        w = ((i + 1) * 2 * PI) / n
      for (let j = 0; j < k; j++)
        add([point(u, j / k), point(w, j / k), point(w, (j + 1) / k), point(u, (j + 1) / k)])
      if (k === 1) for (const v of [0, 1]) add([[0, v - 0.5, 0], point(u, v), point(w, v)])
    }
  }
  return shapes
}
export async function mountScene(host, scene) {
  if (!window.Mobile && !window.forceCanvas) {
    try {
      return await (await loadGenuiAsset('three')).mountScene(host, scene)
    } catch {}
  }
  const faces = scene.meshes.flatMap(mesh)
  const points = faces.flatMap((f) => f.points)
  const mid = [0, 1, 2].map((i) => {
    const a = points.map((p) => p[i])
    return (Math.max(...a) + Math.min(...a)) / 2
  })
  for (const p of points) for (let i = 0; i < 3; i++) p[i] -= mid[i]
  const radius = Math.max(0.01, ...points.map((p) => Math.hypot(...p)))
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')
  host.style.position = 'relative'
  host.replaceChildren(canvas)
  canvas.setAttribute('aria-label', scene.title || tr('三维模型'))
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
  const buttons = document.createElement('div')
  buttons.className = 'sceneViews'
  host.append(buttons)
  let pitch = 0.38,
    yaw = -0.6,
    zoom = 1,
    frame
  function draw() {
    const w = canvas.width,
      h = canvas.height - 60,
      d = (Math.min(w, h) * 0.455 * zoom) / radius
    ctx.clearRect(0, 0, w, h + 60)
    const projected = faces
      .map(({ color, points }) => {
        const p = points.map((v) => rotate(v, [pitch, yaw, 0]))
        return { p, color, depth: p.reduce((z, x) => z + x[2], 0) / p.length }
      })
      .sort((a, b) => a.depth - b.depth)
    for (const { p, color } of projected) {
      const a = p[1].map((v, i) => v - p[0][i]),
        b = p[2].map((v, i) => v - p[0][i])
      const x = a[1] * b[2] - a[2] * b[1],
        y = a[2] * b[0] - a[0] * b[2],
        z = a[0] * b[1] - a[1] * b[0]
      const norm = Math.hypot(x, y, z)
      if (!norm || Math.abs(z) < 1e-10) continue
      const light = 0.75 + (0.38 * Math.sign(z) * (-0.45 * x + 0.8 * y + 0.46 * z)) / norm
      ctx.fillStyle = ctx.strokeStyle =
        'rgb(' +
        color
          .slice(1)
          .match(/../g)
          .map((v) => Math.round(parseInt(v, 16) * light))
          .join(',') +
        ')'
      ctx.beginPath()
      for (const [px, py] of p) ctx.lineTo(w / 2 + px * d, h / 2 - py * d)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }
  const paint = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  const observer = new ResizeObserver(() => {
    canvas.width = Math.max(2, host.clientWidth * 2)
    canvas.height = Math.max(4, host.clientHeight * 2)
    paint()
  })
  observer.observe(host)
  const drag = new Map()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag.set(e.pointerId, [e.clientX, e.clientY])
  }
  canvas.onlostpointercapture = (e) => drag.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    if (!drag.has(e.pointerId)) return
    const [x, y] = drag.get(e.pointerId),
      next = [e.clientX, e.clientY]
    if (drag.size === 1) {
      yaw += (next[0] - x) / 95
      pitch += (next[1] - y) / 95
    } else {
      const [a, b] = [...drag.entries()].find(([id]) => id !== e.pointerId)[1]
      zoom = Math.min(
        3,
        Math.max(
          0.35,
          (zoom * Math.hypot(a - next[0], b - next[1])) / Math.max(1, Math.hypot(a - x, b - y)),
        ),
      )
    }
    drag.set(e.pointerId, next)
    paint()
  }
  for (const [label, x, y] of [
    [tr('主视'), 0, 0],
    [tr('俯视'), PI / 2, 0],
    [tr('左视'), 0, PI / 2],
    [tr('复位'), 0.38, -0.6],
  ]) {
    const btn = document.createElement('button')
    btn.textContent = label
    btn.onclick = () => {
      pitch = x
      yaw = y
      zoom = 1
      paint()
    }
    buttons.append(btn)
  }
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    canvas.remove()
    buttons.remove()
  }
}
