import { tr } from './locale'
import { Copy } from 'lucide-react'
export async function writeClipboard(text) {
  if (window.Mobile) window.Mobile.copy(text)
  else await navigator.clipboard.writeText(text)
  window.notice?.(tr('已复制'))
  return true
}
export function CodeBlock({ code, lang }) {
  return (
    <div className="code">
      <div>
        {lang || tr('文本')}
        <button onClick={() => writeClipboard(code)}>
          <Copy size={15} />
          {tr('复制')}
        </button>
      </div>
      <pre>{code}</pre>
    </div>
  )
}
export const DiffBlock = ({ diffs }) => <CodeBlock code={JSON.stringify(diffs, null, 2)} lang="diff" />
export const JsonTree = ({ data }) => <CodeBlock code={JSON.stringify(data, null, 2)} lang="json" />
