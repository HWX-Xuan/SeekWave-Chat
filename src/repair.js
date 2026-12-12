// Repair computed bindings before the DSH guard discards invalid identifiers.
// Never evaluate model-provided JavaScript.
export function repair(data) {
  if (!Array.isArray(data?.items)) return data
  const nodes = []
  function walk(v) {
    if (Array.isArray(v)) return v.forEach(walk)
    if (!v || typeof v !== 'object') return
    if (v.type) nodes.push(v)
    if (v.items) walk(v.items)
    if (v.tabs) walk(v.tabs)
  }
  walk(data.items)
  const controls = nodes.filter((n) => ['slider', 'input'].includes(n.type))
  const stats = nodes.filter((n) => n.type === 'stat')
  const a = controls.find((n) => /主动.*齿数/.test(n.label))
  const b = controls.find((n) => /从动.*齿数/.test(n.label))
  const rpm = controls.find((n) => /主动.*转速|输入.*转速/.test(n.label))
  const ratio = stats.find((n) => /减速比|传动比/.test(n.label))
  const speed = stats.find((n) => /从动.*转速|输出.*转速/.test(n.label))
  if (a && b && (ratio || (speed && rpm))) {
    const valid = (s) => /^[a-zA-Z_]\w{0,40}$/.test(s || '')
    const defined = new Set()
    for (const [n, id] of [
      [a, 'drive'],
      [b, 'driven'],
      [rpm, 'rpm'],
    ]) {
      if (!n) continue
      if (!valid(n.id) || defined.has(n.id)) n.id = 'sw_' + id
      defined.add(n.id)
    }
    const definitions = Array.isArray(data.computed) ? data.computed : []
    const formulas = []
    const bind = (stat, id, expr, unit) => {
      if (!stat) return
      const ref = String(stat.value).match(/\{\{(\w+)\}\}/)?.[1]
      const name = valid(ref) && !defined.has(ref) ? ref : 'sw_' + id
      defined.add(name)
      stat.value = '{{' + name + '}}' + unit
      formulas.push({ id: name, expr, format: { maximumFractionDigits: 4 } })
    }
    bind(ratio, 'ratio', b.id + '/' + a.id, '')
    if (rpm) bind(speed, 'output', rpm.id + '*' + a.id + '/' + b.id, ' rpm')
    data.computed = [...formulas, ...definitions.filter((f) => !defined.has(f?.id))]
  }
  for (const f of Array.isArray(data.computed) ? data.computed : []) {
    if (typeof f?.expr === 'string')
      f.expr = f.expr
        .replace(/\{\{\s*(\w+)\s*\}\}/g, '$1')
        .replace(/[×·]/g, '*')
        .replace(/÷/g, '/')
        .replace(/^=/, '')
  }
  return data
}
