import { tr } from './locale'
import { useEffect, useState, useRef } from 'react'
import { Atom, Globe, Check, Zap, SlidersHorizontal, RefreshCw, ExternalLink } from 'lucide-react'
import { levels, effortFor } from './model'
import { service, native } from './transport'

const searchNames = ['搜索关闭', '智能搜索', '联网搜索']
const searchKeys = ['off', 'auto', 'web']
export function Modes({ effort, setEffort, mode, setMode, menu, popup }) {
  const index = searchKeys.indexOf(mode)
  const timer = useRef(),
    held = useRef(false)
  const [custom, enter] = useState('')
  const current = levels[effort * 4] || '自定义'
  function choose(v) {
    setEffort(v)
    if (v === 1 && effort !== 1) navigator.vibrate?.(24)
  }
  function cancel() {
    clearTimeout(timer.current)
  }
  useEffect(() => cancel, [])
  return (
    <>
      <button
        className={'chip ' + (!effort ? '' : effort === 1 ? 'ultra' : effort >= 0.75 ? 'strong' : 'on')}
        aria-label={tr('思考强度')}
        onClick={() => popup('think')}
      >
        <Atom />
        {effort ? (current === '自定义' ? Number(effort.toFixed(3)) : current) : tr('深度思考')}
      </button>
      <button
        aria-label={tr(searchNames[index])}
        className={'chip ' + ['', 'on', 'strong'][index]}
        onPointerDown={() => {
          held.current = false
          timer.current = setTimeout(() => {
            held.current = true
            popup('search')
            navigator.vibrate?.(16)
          }, 420)
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onContextMenu={(e) => {
          e.preventDefault()
          cancel()
          held.current = true
          popup('search')
        }}
        onClick={() => {
          if (!held.current) setMode(mode === 'off' ? 'auto' : 'off')
          held.current = false
        }}
      >
        <Globe />
        {tr(searchNames[index])}
      </button>
      {menu && (
        <div
          className={'modeMask ' + (menu === 'search' ? 'searchMenu' : menu)}
          onContextMenu={menu === 'search' ? (e) => e.preventDefault() : undefined}
          onClick={() => popup('')}
        >
          <div className="modeCard" role="dialog" onClick={(e) => e.stopPropagation()}>
            {menu === 'search' && (
              <>
                {searchNames.map((label, i) => (
                  <button
                    key={tr(label)}
                    className={'modeOption ' + (i === index ? 'picked' : '')}
                    onClick={() => {
                      setMode(searchKeys[i])
                      popup('')
                    }}
                  >
                    <Globe />
                    <div>
                      {tr(label)}
                      <small>
                        {
                          [
                            tr('只使用对话上下文'),
                            tr('明确查询先查，其余由模型决定'),
                            tr('每次先联网查询，再回答'),
                          ][i]
                        }
                      </small>
                    </div>
                    {i === index && <Check />}
                  </button>
                ))}
                <p>{tr('独立搜索按次计费，网页内容会增加输入用量。')}</p>
              </>
            )}
            {menu === 'think' && (
              <div className={'effort ' + (effort === 1 ? 'cosmos' : '')}>
                <div className="effortTop">
                  <Zap />
                  <strong>
                    {tr(current)}
                    {current === '自定义' ? ' · ' + effort : ''}
                  </strong>
                  <button aria-label={tr('完成选择')} onClick={() => popup('')}>
                    <Check />
                  </button>
                </div>
                <div className="modelName">DeepSeek Flash</div>
                <div className="track">
                  <div className="fill" style={{ width: effort * 100 + '%' }} />
                  {effort === 1 && (
                    <div className="stars">
                      {Array.from({ length: 24 }, (_, i) => (
                        <i
                          key={i}
                          style={{
                            left: 3 + ((i * 31) % 91) + '%',
                            top: 12 + ((i * 17) % 78) + '%',
                            animationDelay: -i * 0.21 + 's',
                          }}
                        />
                      ))}
                    </div>
                  )}
                  <input
                    aria-label={tr('思考滑杆')}
                    type="range"
                    min={0}
                    max={1}
                    step={0.25}
                    value={effort}
                    onChange={(e) => choose(+e.target.value)}
                  />
                </div>
                <div className="levelRow">
                  {levels.map((l, i) => (
                    <button key={l} onClick={() => choose(i / 4)} className={current === l ? 'lit' : ''}>
                      {l}
                    </button>
                  ))}
                </div>
                <button
                  className="customBtn"
                  onClick={() => {
                    enter(String(effort))
                    popup('custom')
                  }}
                >
                  <SlidersHorizontal /> {tr('自定义')} <span>effort {effort}</span>
                </button>
              </div>
            )}
            {menu === 'custom' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (custom.trim() && +custom >= 0 && +custom <= 1) {
                    choose(+custom)
                    popup('')
                  }
                }}
              >
                <strong>{tr('自定义思考强度')}</strong>
                <p>{tr('输入 0 到 1 之间的数值。0 关闭思考，其余值映射到最近的开启档位。')}</p>
                <input
                  className="key"
                  type="number"
                  min="0"
                  max="1"
                  step="any"
                  autoFocus
                  required
                  aria-label="effort"
                  inputMode="decimal"
                  value={custom}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => enter(e.target.value)}
                />
                <p>
                  {tr('请求档位')} {effortFor(+custom)} {tr('· 官方将 medium 按 high 执行')}
                </p>
                <div className="formActions">
                  <button type="button" onClick={() => popup('think')}>
                    {tr('取消')}
                  </button>
                  <button className="link">{tr('确定')}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export function Toggle({ label, value, change }) {
  return (
    <button className="row switchRow" role="switch" aria-checked={value} onClick={() => change(!value)}>
      <span>{tr(label)}</span>
      <i />
    </button>
  )
}
export function Balance({ connected }) {
  const [status, set] = useState('')
  function refresh() {
    if (!connected) return set(tr('请先设置 API Key'))
    set(tr('正在查询…'))
    service('balance')
      .then((r) =>
        set(
          r.balance_infos?.map((b) => b.currency + ' ' + b.total_balance).join(' · ') ||
            tr('暂无可用余额信息'),
        ),
      )
      .catch((e) => set(e.message))
  }
  useEffect(refresh, [connected])
  return (
    <>
      <section className="balancePanel">
        <div>
          {tr('可用余额')}{' '}
          <button onClick={refresh} aria-label={tr('刷新余额')}>
            <RefreshCw />
          </button>
        </div>
        <strong>{tr(status)}</strong>
        <button
          className="primary"
          onClick={() => window.openLink('https://platform.deepseek.com/top_up')}
        >
          {tr('前往 DeepSeek 官方充值')} <ExternalLink />
        </button>
      </section>
      <p>{tr('余额从官方 API 实时查询。充值在浏览器中进行。')}</p>
    </>
  )
}
export function Usage({ data }) {
  if (!Number.isFinite(data?.total_tokens)) return null
  const hit = data.prompt_cache_hit_tokens ?? data.prompt_tokens_details?.cached_tokens
  const miss = data.prompt_cache_miss_tokens ?? (Number.isFinite(hit) ? data.prompt_tokens - hit : null)
  const items = [
    [tr('缓存命中输入'), hit],
    [tr('未命中输入'), miss],
    [tr('输入'), hit == null && miss == null ? data.prompt_tokens : null],
    [tr('输出'), data.completion_tokens],
  ].filter((x) => Number.isFinite(x[1]))
  return (
    <div className="usage">
      {tr('本次消耗')} {data.total_tokens} tokens
      {items.length ? '（' + items.map((x) => x.join(' ')).join(' · ') + '）' : ''}
    </div>
  )
}
export function Sources({ m }) {
  if (m.searching)
    return (
      <div className="searching">
        <Globe />
        {tr('正在联网检索…')}
      </div>
    )
  if (m.sources?.length)
    return (
      <details className="sources">
        <summary>
          {tr('搜索到')} {m.sources.length} {tr('个网页')}
        </summary>
        {m.sources.map((r, i) => (
          <button key={r.url} onClick={() => window.openLink(r.url)}>
            [{i + 1}] {r.title}
          </button>
        ))}
      </details>
    )
  if (m.searchFailed) return <div className="error">{tr('未取得网页结果')}</div>
  return null
}
const releasePage = 'https://github.com/HWX-Xuan/SeekWave-Chat/releases'
export const version = '0.3.3'
export function newer(tag, base = version) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) return false
  const a = tag.slice(1).split('.'),
    b = base.split('.')
  for (let i = 0; i < 3; i++) if (+a[i] !== +b[i]) return +a[i] > +b[i]
  return false
}
export function useUpdates(enabled, toast) {
  const [status, set] = useState(''),
    [update, found] = useState(null)
  function install(asset) {
    if (!native || !asset.digest?.match(/^sha256:[a-f0-9]{64}$/i)) return window.openLink(releasePage)
    toast(tr('正在下载更新，校验后将请求系统确认'))
    native.upgrade(asset.version, asset.digest.slice(7))
  }
  function check(auto = false) {
    set(tr('正在检查…'))
    service('updates')
      .then((rows) => {
        const candidates = rows
          .filter((r) => !r.draft && newer(r.tag_name))
          .sort((a, b) => (newer(a.tag_name, b.tag_name.slice(1)) ? -1 : 1))
        for (const row of candidates) {
          const asset = row.assets.find((x) => x.name === 'SeekWave-Chat-' + row.tag_name + '.apk')
          if (!asset) continue
          const result = { version: row.tag_name.slice(1), digest: asset.digest }
          found(result)
          set(tr('发现新版本 ') + row.tag_name)
          if (
            auto &&
            localStorage.autoUpdate === 'true' &&
            native &&
            result.digest?.startsWith('sha256:')
          )
            install(result)
          return
        }
        set(tr('已是最新版本'))
      })
      .catch(() => set(tr('检查失败，请稍后重试')))
  }
  useEffect(() => {
    if (!enabled || !native) return
    function resume() {
      if (document.hidden || Date.now() - Number(localStorage.checkedAt || 0) < 21600000) return
      localStorage.checkedAt = Date.now()
      check(true)
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => document.removeEventListener('visibilitychange', resume)
  }, [enabled])
  return { status, check, update, install }
}
