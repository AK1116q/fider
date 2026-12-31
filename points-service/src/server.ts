import { timingSafeEqual } from "node:crypto"
import { createServer, type IncomingMessage } from "node:http"
import { entries, migrate, pool, store } from "./db.ts"
import { Conflict, id, InputError, policy } from "./rules.ts"
import { readFile } from "node:fs/promises"
import { listSeasons, readSeason } from "./board.ts"
import { demo, demoSeasons } from "./demo.ts"

const source = process.env.FIDER_SOURCE ?? ""
const board = source + ":" + id(Number(process.env.FIDER_TENANT_ID))
const hook = process.env.POINTS_WEBHOOK_TOKEN ?? ""
const review = process.env.POINTS_REVIEW_TOKEN ?? ""
const view = process.env.POINTS_VIEW_TOKEN ?? ""
if (view && (view.length < 32 || view === review || view === hook)) throw new Error("Provide a distinct read-only credential")
if (!/^[\w.-]{1,64}$/.test(source) || hook.length < 32 || review.length < 32 || hook === review) {
  throw new Error("Provide a source and two distinct service secrets")
}
function authorized(req: IncomingMessage, key: string) {
  const actual = Buffer.from(req.headers.authorization ?? "")
  const expected = Buffer.from("Bearer " + key)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

await migrate()
const assets = new Map([
  ["/", ["index.html", "text/html"]], ["/leaderboard", ["index.html", "text/html"]],
  ["/board.css", ["board.css", "text/css"]], ["/board.js", ["board.js", "text/javascript"]],
  ["/avatar.js", ["avatar.js", "text/javascript"]], ["/mark.svg", ["mark.svg", "image/svg+xml"]],
  ["/celebrate.svg", ["celebrate.svg", "image/svg+xml"]],
])
const server = createServer({ requestTimeout: 15000 }, async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Referrer-Policy", "no-referrer")
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  const send = (status: number, data: object) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" })
    res.end(JSON.stringify(data))
  }
  try {
    const path = req.url ?? ""
    const route = path.split("?")[0]
    const asset = assets.get(route)
    if (req.method === "GET" && asset) {
      const bytes = await readFile(new URL("./web/" + asset[0], import.meta.url))
      res.writeHead(200, { "Content-Type": asset[1] + "; charset=utf-8", "Cache-Control": "no-cache" })
      res.end(bytes)
      return
    }
    if (req.method === "GET" && route === "/api/leaderboard") {
      const params = new URL(path, "http://localhost").searchParams
      const mode = params.get("mode") ?? "demo"
      if (mode !== "demo" && mode !== "live") throw new InputError("invalid mode")
      if (mode === "live" && (!view || !authorized(req, view))) return send(401, { error: "viewer credential required" })
      const seasons = mode === "demo" ? demoSeasons : await listSeasons(board)
      const season = params.get("season") ?? seasons[0]
      if (!seasons.includes(season)) throw new InputError("unknown season")
      const members = mode === "demo" ? demo(season) : await readSeason(board, season)
      return send(200, { mode, season, seasons, members, policy, board: mode === "live" ? board : undefined })
    }
    if (path === "/health" && req.method === "GET") {
      await pool.query("SELECT 1")
      return send(200, { ok: true })
    }
    const ledger = /^\/ledger\/([1-9]\d*)$/.exec(path)
    if (ledger && req.method === "GET") {
      if (!authorized(req, review)) return send(401, { error: "unauthorized" })
      return send(200, await entries(board, id(Number(ledger[1]))))
    }
    if (req.method !== "POST" || !["/webhooks/fider", "/review"].includes(path)) {
      return send(404, { error: "not found" })
    }
    const channel = path === "/review" ? "review" : "webhook"
    if (!authorized(req, channel === "review" ? review : hook)) return send(401, { error: "unauthorized" })
    if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return send(415, { error: "JSON required" })
    }
    let size = 0
    const chunks: Buffer[] = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 65536) return send(413, { error: "too large" })
      chunks.push(chunk)
    }
    let data: unknown
    try { data = JSON.parse(Buffer.concat(chunks).toString()) }
    catch { throw new InputError("invalid JSON") }
    const { receiptId, written, state } = await store(board, channel, data)
    send(200, { receiptId, written, held: !!state.hold, closed: state.closed, capped: state.capped })
  } catch (error) {
    if (error instanceof InputError) return send(400, { error: error.message })
    if (error instanceof Conflict) return send(409, { error: error.message })
    console.error("Request failed", (error as { code?: string })?.code ?? "unknown")
    send(503, { error: "service unavailable" })
  }
})
server.listen(3010, process.env.POINTS_HOST ?? "127.0.0.1", () => console.log("Points service ready on 3010"))
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(() => void pool.end()))
