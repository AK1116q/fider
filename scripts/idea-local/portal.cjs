// Only this relay joins the loopback-facing network. Never pass the site's cookies to Mailpit.
const http = require("node:http")
for (const [local, hostname, port] of [[3200, "app", 3000], [8225, "mail", 8025]]) {
  http.createServer((req, res) => {
    if (req.headers.host !== "127.0.0.1:" + local) return res.writeHead(403).end()
    const headers = { ...req.headers }
    if (hostname === "mail") {
      delete headers.cookie
      delete headers.authorization
    }
    const upstream = http.request({ hostname, port, path: req.url, headers, method: req.method }, (response) => {
      res.writeHead(response.statusCode, response.headers)
      response.pipe(res)
    })
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502)
      res.end()
    })
    req.pipe(upstream)
  }).listen(local)
}
