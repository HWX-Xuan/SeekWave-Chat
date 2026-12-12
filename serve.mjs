import { createServer } from 'node:http'
import fs from 'node:fs'
import { extname } from 'node:path'
export const server = createServer((req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (
    !/^(engines\/|fonts\/)?[\w.-]+$/.test(file) ||
    !fs.statSync('dist/' + file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404).end()
    return
  }
  const type = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.txt': 'text/plain',
  }[extname(file)]
  res.setHeader('Content-Type', type ? type + '; charset=utf-8' : 'application/octet-stream')
  fs.createReadStream('dist/' + file).pipe(res)
}).listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
  console.log('http://127.0.0.1:' + server.address().port),
)
