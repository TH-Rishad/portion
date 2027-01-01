import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const types = {
  '.js': 'application/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff',
}
const port = Number(process.env.PORT || 4173)
http
  .createServer(async (req, res) => {
    try {
      const file = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
      if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file)) throw Error()
      const body = await readFile('docs/' + file)
      res
        .writeHead(200, {
          'Content-Type': types[extname(file)] || 'text/plain',
          'Cache-Control': 'no-cache',
        })
        .end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  .listen(port, '127.0.0.1', () => console.log('Open http://localhost:' + port))
