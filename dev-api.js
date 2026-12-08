import http from 'node:http'
import handler from './api/token.js'

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost:3001')
    if (url.pathname !== '/api/token') {
      res.statusCode = 404
      return res.end()
    }
    req.query = Object.fromEntries(url.searchParams)
    res.status = (code) => {
      res.statusCode = code
      return res
    }
    res.json = (data) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(data))
    }
    await handler(req, res)
  })
  .listen(3001, () => console.log('API running on http://localhost:3001'))