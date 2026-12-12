import path from 'node:path'
import fs from 'node:fs'
import { build } from 'esbuild'
fs.mkdirSync('dist/engines', { recursive: true })
const dsh = 'node_modules/@changfenhuang/dsh-genui/'
for (const name of ['icons', 'three', 'echarts-core', 'echarts-full']) {
  fs.copyFileSync(dsh + 'lib/assets/' + name + '.js', 'dist/engines/' + name + '.js')
}
fs.copyFileSync('src/index.html', 'dist/index.html')
const { metafile } = await build({
  alias: { '@deepseek-ai/dsh-client-ui-primitives': './src/primitives.jsx' },
  entryPoints: ['src/app.jsx'],
  bundle: true,
  plugins: [
    {
      name: 'mobile-scene',
      setup(build) {
        build.onResolve({ filter: /\/scene3d-lazy\.ts$/ }, () => ({
          path: path.resolve('src/scene.js'),
        }))
      },
    },
  ],
  metafile: true,
  outdir: 'dist',
  minify: true,
  jsx: 'automatic',
  target: 'chrome100',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: {
    '.module.css': 'local-css',
    '.woff2': 'dataurl',
    '.woff': 'file',
    '.ttf': 'file',
    '.svg': 'dataurl',
  },
  assetNames: 'fonts/[name]-[hash]',
  legalComments: 'eof',
})
const names = new Set(
  Object.keys(metafile.inputs)
    .map((x) => x.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
    .filter(Boolean),
)
let notices = fs.readFileSync('LICENSE', 'utf8') + '\n'
for (const dir of [...names].sort()) {
  const p = JSON.parse(fs.readFileSync(dir + '/package.json'))
  const licenses = fs
    .readdirSync(dir)
    .filter((f) => /^(licen[sc]e|notice|third_party_notices)([.-]|$)/i.test(f))
  notices += '\n\n' + p.name + ' ' + p.version + ' (' + p.license + ')\n'
  for (const f of licenses) notices += fs.readFileSync(dir + '/' + f, 'utf8')
  if (['remark-math', 'rehype-katex'].includes(p.name))
    notices += fs
      .readFileSync('LICENSE', 'utf8')
      .replace('2026 SeekWave Chat contributors', 'Junyoung Choi')
  else if (!licenses.length) console.warn('Check notice:', dir)
}
fs.writeFileSync('dist/licenses.txt', notices)
