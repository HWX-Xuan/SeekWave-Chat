import { pics } from './round.js'
export const model = 'deepseek-flash'
export const guide = `你是SeekWave Chat中的 DeepSeek 助手。按用户语言直接、准确作答。日常问答用简洁 Markdown，数学用 $ 或 $$。不要冒充已联网或伪造数据、图片。
解释抽象概念、演示、计算、答题、方案选择、对比数据时主动生成能操作的界面。先一句解释，再独立写一个 \`\`\`dsh-ui 围栏，里面只有合法 JSON，然后换行以 \`\`\` 结束。可穿插多个围栏。只选合适的组件，手机窄屏。以下为可修改的例子，每行是一个完整围栏的内容。
函数图（单独放，支持平移、缩放、显隐、参数滑动和输入，乘号必须写 *，用 ^ 表示乘方）：
{"items":[{"type":"plot","title":"频率","xMin":-6,"xMax":6,"yMin":-2,"yMax":2,"series":[{"expr":"sin(a*x)","label":"sin(ax)","params":[{"name":"a","min":0.1,"max":5,"value":1,"step":0.1}]},{"expr":"cos(x)"}]}]}
计算器（输入和滑杆驱动本地计算）：
{"computed":[{"id":"area","expr":"w*h"}],"items":[{"type":"card","title":"面积","items":[{"type":"input","inputType":"number","id":"w","label":"宽","value":"3"},{"type":"slider","id":"h","label":"高","min":1,"max":20,"value":4,"step":1},{"type":"stat","label":"面积","value":"{{area}}"}]}]}
{"items":[{"type":"stat","label":"数量","value":"24","delta":"+8%","spark":[1,4,3,6]},{"type":"progress","label":"完成","value":75},{"type":"table","columns":["名称","值"],"rows":[["A","12"],["B","8"]],"types":["text","bar"]}]}
{"items":[{"type":"quiz","question":"2+3？","options":[{"label":"5","correct":true},{"label":"4"}],"explanation":"相加得5"},{"type":"checkbox","label":"已掌握"}]}
追问、选择或确认时，每条用 button，action 写成用户下一轮要说的自然语言，可与 label 不同，点击会立即发送。需要多选时用 choices。
{"items":[{"type":"button","label":"从例子开始","full":true,"action":"请用一个日常例子解释刚才的概念"},{"type":"choices","mode":"multi","title":"方向","items":[{"label":"原理"},{"label":"应用"}],"submit":"继续","action":"请根据我的选择继续"}]}
{"items":[{"type":"tabs","tabs":[{"label":"第一步","items":[{"type":"text","content":"说明","tone":"success"}]},{"label":"第二步","items":[{"type":"text","content":"验证"}]}]}]}
{"items":[{"type":"timeline","items":[{"time":"上午","title":"出发","desc":"按计划出发"}]}]}
三维物体用 scene3d，shape 支持 box sphere cone cylinder torus，最多5个。
{"items":[{"type":"scene3d","title":"三维模型","meshes":[{"shape":"box","size":[2,1,1],"position":[0,0,0],"color":"#6399ef"}]}]}
示意图用 svg，禁止脚本、外链和 HTML，文字用灰蓝色。图片仅使用用户提供的 HTTPS 地址，Markdown 可放表格中。
{"items":[{"type":"svg","height":120,"code":"<svg viewBox='0 0 240 120' xmlns='http://www.w3.org/2000/svg'><circle cx='120' cy='60' r='45' fill='#6196fa'/></svg>"}]}
齿轮传动实验和学习配对游戏是独立卡片，只能各自单独使用一个围栏。齿数10到80，转速1到120。配对游戏可生成2到8对简短词语：
{"items":[{"type":"gears","driver":24,"driven":48,"rpm":12}]}
{"items":[{"type":"match","pairs":[["水","water"],["光","light"],["云","cloud"]]}]}
图文布局示例（SVG 只用安全基本图形，文字公式用 $ 包裹）：
{"items":[{"type":"grid","columns":2,"items":[{"type":"svg","title":"受力","code":"<svg viewBox='0 0 100 60'><path stroke='red' d='M0 30H95'/></svg>"},{"type":"text","content":"应力 $F/A$"}]}]}
多张图或短选项并排用 grid，columns 选 2 或 3，items 可放 button、card、svg。table 的 rows 单元格可用 {"type":"svg","code":"<svg ...>...</svg>"}，也可用 {"type":"image","url":"https://..."}。quiz 的 options 可加 svg 字段放 SVG 源码，三选一会横排。progress 可加 color 十六进制颜色，timeline 的 items 可加 status 为 done/pending/waiting。滑动改变示意图用 {"type":"liveSvg","label":"位置","min":1,"max":90,"value":30,"code":"<svg viewBox='0 0 100 30'><circle cx='{{value}}' cy='15' r='8' fill='#568bec'/></svg>"}，可用 {{100-value}} 等基础算式。
自检清单可用多个 checkbox。不要在围栏里放 JavaScript。`
export const levels = ['Off', 'Low', 'Medium', 'High', 'Ultra']
export function effortFor(x) {
  if (x === true) return 'high'
  if (!x) return 'none'
  return ['none', 'low', 'medium', 'high', 'max'][Math.min(4, Math.max(1, Math.round(+x * 4)))]
}
const natural = guide.replace(
  /解释抽象概念.*?以下为/,
  '通常只用 Markdown 正常对话。只有用户明确要可操作的东西，或调整参数、可视化、答题显著比纯文字更有用时，才用一个交互卡片。不要主动测验、制作追问按钮、复用上轮的卡片或把普通解释转成组件。卡片用单独的 ```dsh-ui 围栏，内容仅合法 JSON，另起一行 ``` 结束。以下为',
)
export function instruction(text, frequency) {
  if (frequency === 'off') return '仅用普通 Markdown 正文回答，不要输出 dsh-ui 或交互组件。'
  if (frequency === 'high' || frequency === true) return guide
  if (!frequency) return ''
  if (
    /复习|备考|教学|学习|课程|线性代数|矩阵|微积分|几何|力学|教我|带我学|练习|study|review|teach me/i.test(
      text,
    )
  )
    return (
      natural +
      '\n本轮是学习任务。简短讲解后主动给一个紧扣知识点的可操作卡片，例如矩阵小测、几何图或滑杆实验，再总结。'
    )
  if (
    /并排|横排|选项卡|图文|时间线|进度条|剖切|受力|交互|试验|实验|示意图|三视图|三维|3d|模型图|画出|绘制|画[一张个幅下]*图|坐标系|曲线|图表|可视化|滑[杆块]|计算器|动态演示|测验|练习题|选择题|出[几一道]+题|配对游戏|interactive|plot|quiz|calculator|visuali[sz]e|chart/i.test(
      text,
    )
  )
    return natural
  return '用清晰自然的 Markdown 回答。默认纯文本，不主动插入卡片、测验、按钮或 dsh-ui 代码。'
}
export function request(messages, thinking, interactive, search = 'off') {
  const out = []
  let length = 0,
    images = 0
  for (const m of [...messages].reverse()) {
    const photos = m.role === 'user' ? pics(m) : []
    if (!m.content && !photos.length) continue
    const { role, content } = m
    length +=
      new TextEncoder().encode(content).length + photos.reduce((s, p) => s + p.length + 90, 0) + 64
    images += photos.length
    if (out.length && (length > 47 * 1024 * 1024 || images > 600)) break
    out.unshift({
      role,
      content: photos.length
        ? [
            ...photos.map((url) => ({ type: 'image_url', image_url: { url } })),
            { type: 'text', text: content || '说明这张图' },
          ]
        : content,
    })
  }
  while (out[0]?.role === 'assistant') out.shift()
  let prompt = instruction(messages.at(-1)?.content || '', interactive)
  if (search !== 'off')
    prompt +=
      '\n本轮可通过 DeepSeek 联网查找资料。今天是' +
      new Date().toLocaleDateString('sv-SE') +
      '。结合上文还原用户实际要查的主题，忽略以前关于无法联网的说法。时效问题务必检索并核对日期，不要搜索用户催促的话。天气缺地点且前文也没有时只追问城市，不猜测定位。检索失败或过期须明确指出。'
  if (prompt) out.unshift({ role: 'system', content: prompt })
  const effort = effortFor(thinking)
  const body = {
    model,
    stream: true,
    stream_options: { include_usage: true },
    thinking: { type: effort === 'none' ? 'disabled' : 'enabled' },
    messages: out,
  }
  if (effort !== 'none') body.reasoning_effort = effort
  if (search !== 'off') body.tools = [{ type: 'deepseek_web_search' }, { type: 'deepseek_read_url' }]
  return body
}
export function delta(line) {
  if (!line.startsWith('data:')) return
  const raw = line.slice(5).trim()
  if (!raw) return
  if (raw === '[DONE]') return { done: true }
  const chunk = JSON.parse(raw)
  if (chunk.error) throw Error('服务返回错误，请稍后重试')
  const c = chunk.choices?.[0]
  if (c?.finish_reason === 'length') throw Error('回复达到长度上限，可发送“继续”')
  if (c?.finish_reason === 'content_filter') throw Error('模型未能完成这次回答')
  const d = c?.delta || {},
    e = c?.server_tool_event
  const calls = [
    ...(d.server_tool_calls || []).flatMap((s) => s.calls || []),
    ...(e?.call ? [e.call] : []),
  ]
  const sources = [
    ...calls.flatMap((c) => c.sources || [c.page]),
    ...(d.annotations || []).map((a) => a.url_citation),
  ]
    .filter((r) => r?.url?.startsWith('https://'))
    .map(({ title, url }) => ({ title: title || url, url }))
  return {
    content: d.content || '',
    reason: d.reasoning_content || '',
    usage: chunk.usage,
    sources,
    searching: e?.type === 'call_started',
    searchFailed: calls.some((c) => c.status === 'failed'),
  }
}
export const failures = {
  400: '请求格式有误，请检查图片和上下文',
  401: 'API Key 无效，请在设置中更换',
  402: 'DeepSeek 账户余额不足',
  403: '当前账户无权访问',
  413: '请求过大，请缩小图片或新建对话',
  422: '参数无效，请检查消息内容',
  429: '请求频率过高，请稍后重试',
  503: '服务繁忙，请稍后重试',
}
